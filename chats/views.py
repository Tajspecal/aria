import json
import uuid
from datetime import timedelta
from functools import wraps

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_http_methods

from users.models import (
    ChannelSubscription,
    Profile,
    ProfileBlock,
    ProfileFollow,
    ProfileNote,
)
from users.chat_data import get_unread_counts
from users.language_catalog import SUPPORTED_LANGUAGE_CODES, normalize_language_code
from users.profile_data import PROFILE_THEMES
from users.translations import get_ui_text

from .models import (
    Channel,
    ChannelPost,
    ChatMessage,
    ChannelComment,
    ConversationMember,
    DirectConversation,
    GroupChatMessage,
    GroupConversation,
    GroupMember,
    MessageRequest,
)

MAX_MESSAGE_LENGTH = 2000


def _language_for(user):
    profile = Profile.objects.filter(user=user).only('ui_language').first()
    return profile.ui_language if profile else 'ru'


def _text(user, key):
    return get_ui_text(_language_for(user)).get(key, key)


def _api_login_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse(
                {'error': get_ui_text('ru')['chat_api_error_auth']},
                status=401,
            )
        return view(request, *args, **kwargs)

    return wrapped


def _json_body(request):
    try:
        body = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None
    return body if isinstance(body, dict) else None


def _conversation_for_user(user, conversation_id):
    return DirectConversation.objects.filter(
        Q(first_user=user) | Q(second_user=user),
        pk=conversation_id,
        members__user=user,
        members__deleted_at__isnull=True,
    ).first()


def _display_name(user):
    try:
        return user.profile.display_name or user.username
    except Profile.DoesNotExist:
        return user.username


def _serialize_message(message, viewer=None):
    data = {
        'id': message.pk,
        'sender_id': message.sender_id,
        'sender_name': _display_name(message.sender),
        'content': message.content,
        'created_at': message.created_at.isoformat(),
    }
    if viewer is not None:
        data['is_mine'] = message.sender_id == viewer.pk
    return data


def _serialize_group_message(message, viewer):
    return {
        'id': message.pk,
        'sender_id': message.sender_id,
        'sender_name': _display_name(message.sender) if message.sender else '',
        'content': message.content,
        'created_at': message.created_at.isoformat(),
        'is_mine': message.sender_id == viewer.pk,
        'is_system': message.is_system,
        'is_group': True,
    }


def _broadcast_message(conversation_id, message):
    async_to_sync(get_channel_layer().group_send)(
        f'chat_{conversation_id.hex}',
        {
            'type': 'chat.message',
            'message': _serialize_message(message),
        },
    )


def _broadcast_group_message(group_id, message):
    async_to_sync(get_channel_layer().group_send)(
        f'group_{group_id.hex}',
        {
            'type': 'chat.message',
            'message': _serialize_group_message(message, message.sender),
        },
    )


@require_GET
@_api_login_required
def search_users(request):
    query = request.GET.get('q', '').strip()[:80]
    scope = request.GET.get('scope', 'all')
    if scope not in ('all', 'mutual'):
        scope = 'all'
    if scope == 'all' and len(query) < 2:
        return JsonResponse({'results': []})

    profiles = Profile.objects.filter(
        public_profile=True,
    ).exclude(
        user=request.user,
    )
    if scope == 'mutual':
        following_ids = set(
            ProfileFollow.objects.filter(
                follower=request.user,
            ).values_list('followed_id', flat=True),
        )
        follower_ids = set(
            ProfileFollow.objects.filter(
                followed=request.user,
            ).values_list('follower_id', flat=True),
        )
        mutual_ids = following_ids & follower_ids
        profiles = profiles.filter(user_id__in=mutual_ids)
        if query:
            profiles = profiles.filter(
                Q(display_name__icontains=query)
                | Q(user__username__icontains=query),
            )
    elif query:
        profiles = profiles.filter(
            Q(display_name__icontains=query)
            | Q(user__username__icontains=query),
        )

    profiles = profiles.select_related(
        'user',
    ).order_by(
        'display_name',
        'user__username',
    )

    return JsonResponse({
        'results': [
            {
                'id': profile.user_id,
                'username': profile.user.username,
                'display_name': profile.display_name or profile.user.username,
            }
            for profile in profiles
        ],
    })


@require_http_methods(['POST'])
@_api_login_required
def create_message_request(request):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    try:
        recipient_id = int(body.get('recipient_id'))
    except (TypeError, ValueError):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )

    User = get_user_model()
    recipient = User.objects.filter(pk=recipient_id).first()
    if recipient is None or not Profile.objects.filter(
        user=recipient,
        public_profile=True,
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=404,
        )
    if recipient.pk == request.user.pk:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_self')},
            status=400,
        )
    if ProfileBlock.objects.filter(
        Q(blocker=request.user, blocked=recipient)
        | Q(blocker=recipient, blocked=request.user),
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_error_blocked')},
            status=403,
        )

    opening_message = body.get('opening_message', '')
    if not isinstance(opening_message, str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    opening_message = opening_message.strip()
    if len(opening_message) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    first_user, second_user = sorted(
        (request.user, recipient),
        key=lambda user: user.pk,
    )
    conversation = DirectConversation.objects.filter(
        first_user=first_user,
        second_user=second_user,
    ).first()
    if conversation:
        ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
        ).update(deleted_at=None)
        return JsonResponse({
            'status': 'conversation_exists',
            'conversation_id': str(conversation.pk),
        })

    incoming = MessageRequest.objects.filter(
        sender=recipient,
        recipient=request.user,
        status=MessageRequest.Status.PENDING,
    ).first()
    if incoming:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_incoming')},
            status=409,
        )

    existing = MessageRequest.objects.filter(
        sender=request.user,
        recipient=recipient,
        status=MessageRequest.Status.PENDING,
    ).first()
    if existing:
        if existing.conversation_id:
            ConversationMember.objects.filter(
                conversation_id=existing.conversation_id,
                user=request.user,
            ).update(deleted_at=None)
            return JsonResponse({
                'status': 'conversation_exists',
                'conversation_id': str(existing.conversation_id),
            })
        return JsonResponse({
            'status': 'pending',
            'request_id': existing.pk,
        })

    try:
        with transaction.atomic():
            conversation, _ = DirectConversation.objects.get_or_create(
                first_user=first_user,
                second_user=second_user,
            )
            now = timezone.now()
            for participant in (first_user, second_user):
                ConversationMember.objects.get_or_create(
                    conversation=conversation,
                    user=participant,
                    defaults={'last_read_at': now, 'deleted_at': None},
                )
                ConversationMember.objects.filter(
                    conversation=conversation,
                    user=participant,
                ).update(deleted_at=None)
            message_request = MessageRequest.objects.create(
                sender=request.user,
                recipient=recipient,
                opening_message=opening_message,
                conversation=conversation,
            )
    except IntegrityError:
        message_request = MessageRequest.objects.filter(
            sender=request.user,
            recipient=recipient,
            status=MessageRequest.Status.PENDING,
        ).first()
        if message_request is None:
            raise

    return JsonResponse({
        'status': 'conversation_exists',
        'conversation_id': str(message_request.conversation_id),
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def create_group(request):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    name = body.get('name')
    description = body.get('description', '')
    language = body.get('language', 'general')
    if isinstance(language, str):
        language = normalize_language_code(language)
    member_ids = body.get('member_ids')
    try:
        theme_index = int(body.get('theme_index', 0))
    except (TypeError, ValueError):
        theme_index = -1

    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 40:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_name')},
            status=400,
        )
    if not isinstance(description, str) or len(description.strip()) > 200:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    allowed_languages = SUPPORTED_LANGUAGE_CODES | {'general'}
    if (
        not isinstance(language, str)
        or language not in allowed_languages
        or theme_index not in range(len(PROFILE_THEMES))
    ):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    if not isinstance(member_ids, list) or not member_ids:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_members')},
            status=400,
        )

    try:
        member_ids = {int(member_id) for member_id in member_ids}
    except (TypeError, ValueError):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )
    if request.user.pk in member_ids:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )

    members = list(
        get_user_model().objects.filter(
            pk__in=member_ids,
            profile__public_profile=True,
        ),
    )
    if len(members) != len(member_ids):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=404,
        )

    following_ids = set(
        ProfileFollow.objects.filter(
            follower=request.user,
        ).values_list('followed_id', flat=True),
    )
    follower_ids = set(
        ProfileFollow.objects.filter(
            followed=request.user,
        ).values_list('follower_id', flat=True),
    )
    mutual_ids = following_ids & follower_ids
    if not member_ids.issubset(mutual_ids):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_mutual')},
            status=400,
        )
    blocked_ids = set(
        ProfileBlock.objects.filter(
            Q(blocker=request.user) | Q(blocked=request.user),
        ).filter(
            Q(blocker_id__in=member_ids) | Q(blocked_id__in=member_ids),
        ).values_list('blocker_id', flat=True),
    )
    blocked_ids.update(
        ProfileBlock.objects.filter(
            Q(blocker=request.user) | Q(blocked=request.user),
        ).filter(
            Q(blocker_id__in=member_ids) | Q(blocked_id__in=member_ids),
        ).values_list('blocked_id', flat=True),
    )
    blocked_ids.discard(request.user.pk)
    if blocked_ids & member_ids:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_mutual')},
            status=400,
        )

    with transaction.atomic():
        group = GroupConversation.objects.create(
            creator=request.user,
            name=name.strip(),
            description=description.strip(),
            language=language,
            theme_index=theme_index,
        )
        GroupMember.objects.create(
            group=group,
            user=request.user,
            role=GroupMember.Role.OWNER,
            last_read_at=timezone.now(),
        )
        GroupMember.objects.bulk_create([
            GroupMember(group=group, user=member)
            for member in members
        ])

    return JsonResponse({
        'id': str(group.pk),
        'name': group.name,
        'status': 'created',
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def add_group_members(request, group_id):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    raw_user_ids = body.get('user_ids')
    if not isinstance(raw_user_ids, list) or not raw_user_ids:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_members')},
            status=400,
        )
    try:
        user_ids = {int(user_id) for user_id in raw_user_ids}
    except (TypeError, ValueError):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )
    if request.user.pk in user_ids:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )

    group = GroupConversation.objects.filter(
        pk=group_id,
        members__user=request.user,
        members__deleted_at__isnull=True,
    ).first()
    if group is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group')},
            status=404,
        )
    members = list(
        get_user_model().objects.filter(
            pk__in=user_ids,
            profile__public_profile=True,
        ),
    )
    if len(members) != len(user_ids):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=404,
        )

    following_ids = set(
        ProfileFollow.objects.filter(
            follower=request.user,
        ).values_list('followed_id', flat=True),
    )
    follower_ids = set(
        ProfileFollow.objects.filter(
            followed=request.user,
        ).values_list('follower_id', flat=True),
    )
    if not user_ids.issubset(following_ids & follower_ids):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_mutual')},
            status=400,
        )
    if ProfileBlock.objects.filter(
        Q(blocker=request.user, blocked_id__in=user_ids)
        | Q(blocked=request.user, blocker_id__in=user_ids),
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group_mutual')},
            status=400,
        )

    now = timezone.now()
    added = 0
    with transaction.atomic():
        for member in members:
            membership = GroupMember.objects.filter(
                group=group,
                user=member,
            ).first()
            if membership and membership.deleted_at is None:
                continue
            if membership:
                membership.role = GroupMember.Role.MEMBER
                membership.joined_at = now
                membership.last_read_at = now
                membership.deleted_at = None
                membership.save(update_fields=(
                    'role',
                    'joined_at',
                    'last_read_at',
                    'deleted_at',
                ))
            else:
                GroupMember.objects.create(
                    group=group,
                    user=member,
                    last_read_at=now,
                )
            added += 1
        group.updated_at = now
        group.save(update_fields=('updated_at',))

    return JsonResponse({'added': added, 'status': 'ok'})


@require_http_methods(['POST'])
@_api_login_required
def leave_group(request, group_id):
    with transaction.atomic():
        group = GroupConversation.objects.select_for_update().filter(
            pk=group_id,
            members__user=request.user,
            members__deleted_at__isnull=True,
        ).first()
        if group is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_group')},
                status=404,
            )
        membership = GroupMember.objects.select_for_update().filter(
            group=group,
            user=request.user,
            deleted_at__isnull=True,
        ).first()
        if membership is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_group')},
                status=404,
            )
        membership.deleted_at = timezone.now()
        membership.save(update_fields=('deleted_at',))
        if membership.role == GroupMember.Role.OWNER:
            successor = GroupMember.objects.select_for_update().filter(
                group=group,
                deleted_at__isnull=True,
            ).exclude(
                user=request.user,
            ).order_by(
                'joined_at',
                'pk',
            ).first()
            if successor:
                successor.role = GroupMember.Role.OWNER
                successor.save(update_fields=('role',))
                group.creator = successor.user
        group.updated_at = timezone.now()
        group.save(update_fields=('creator', 'updated_at'))

    return JsonResponse({'status': 'left'})


@require_http_methods(['POST'])
@_api_login_required
def publish_note(request):
    body = _json_body(request)
    if body is None or not isinstance(body.get('text'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    text = body['text'].strip()
    if not text:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_note_empty')},
            status=400,
        )
    if len(text) > 60:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_note_long')},
            status=400,
        )

    now = timezone.now()
    note, _ = ProfileNote.objects.update_or_create(
        user=request.user,
        defaults={
            'text': text,
            'expires_at': now + timedelta(hours=24),
        },
    )
    return JsonResponse({
        'text': note.text,
        'expires_at': note.expires_at.isoformat(),
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def delete_note(request):
    ProfileNote.objects.filter(user=request.user).delete()
    return JsonResponse({'ok': True})


@require_GET
@_api_login_required
def unread_counts(request):
    return JsonResponse(get_unread_counts(request.user))


@require_http_methods(['POST'])
@_api_login_required
def create_channel_post(request, channel_id):
    channel = Channel.objects.filter(
        pk=channel_id,
        is_active=True,
    ).first()
    if channel is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel')},
            status=404,
        )
    if not request.user.is_superuser and channel.administrator_id != request.user.pk:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel_admin')},
            status=403,
        )

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    post = ChannelPost.objects.create(
        channel=channel,
        sender=_display_name(request.user),
        text=content,
    )
    return JsonResponse({
        'post_id': post.post_id,
        'text': post.text,
        'status': 'published',
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def create_channel_comment(request, channel_id, post_id):
    post = ChannelPost.objects.select_related(
        'channel',
    ).filter(
        channel_id=channel_id,
        channel__is_active=True,
        post_id=post_id,
        is_published=True,
    ).first()
    if post is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_post')},
            status=404,
        )
    is_channel_admin = (
        request.user.is_superuser
        or post.channel.administrator_id == request.user.pk
    )
    is_subscribed = ChannelSubscription.objects.filter(
        user=request.user,
        channel_id=channel_id,
    ).exists()
    if not is_channel_admin and not is_subscribed:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_comment_subscription')},
            status=403,
        )

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > 1000:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_comment_long')},
            status=400,
        )

    comment = ChannelComment.objects.create(
        channel_id=channel_id,
        post_id=post_id,
        user=request.user,
        content=content,
    )
    profile = getattr(request.user, 'profile', None)
    name = (
        (profile.display_name if profile else '')
        or request.user.get_full_name()
        or request.user.username
    )
    return JsonResponse({
        'comment': {
            'name': name,
            'username': request.user.username,
            'initial': name[:1].upper(),
            'content': comment.content,
            'time': timezone.localtime(comment.created_at).strftime('%H:%M'),
        },
        'count': len(post.demo_comments)
        + ChannelComment.objects.filter(
            channel_id=channel_id,
            post_id=post_id,
        ).count(),
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def channel_subscription_toggle(request, channel_id):
    if not Channel.objects.filter(pk=channel_id, is_active=True).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel')},
            status=404,
        )

    subscription = ChannelSubscription.objects.filter(
        user=request.user,
        channel_id=channel_id,
    ).first()
    if subscription:
        subscription.delete()
        subscribed = False
    else:
        ChannelSubscription.objects.create(
            user=request.user,
            channel_id=channel_id,
            last_read_at=timezone.now(),
        )
        subscribed = True
    return JsonResponse({'subscribed': subscribed})


@require_http_methods(['POST'])
@_api_login_required
def delete_chats(request):
    body = _json_body(request)
    if body is None or not isinstance(body.get('chat_ids'), list):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    direct_ids = set()
    group_ids = set()
    request_ids = set()
    for raw_id in body['chat_ids']:
        if not isinstance(raw_id, str):
            continue
        if raw_id.startswith('grp_'):
            try:
                group_ids.add(uuid.UUID(raw_id[4:]))
            except (ValueError, TypeError):
                continue
        elif raw_id.startswith('req_'):
            try:
                request_ids.add(int(raw_id[4:]))
            except (ValueError, TypeError):
                continue
        else:
            try:
                direct_ids.add(uuid.UUID(raw_id))
            except (ValueError, TypeError, AttributeError):
                continue

    now = timezone.now()
    ConversationMember.objects.filter(
        conversation_id__in=direct_ids,
        user=request.user,
    ).update(deleted_at=now)
    GroupMember.objects.filter(
        group_id__in=group_ids,
        user=request.user,
    ).update(deleted_at=now)
    MessageRequest.objects.filter(
        pk__in=request_ids,
        sender=request.user,
    ).update(hidden_for_sender=True)
    MessageRequest.objects.filter(
        pk__in=request_ids,
        recipient=request.user,
    ).update(hidden_for_recipient=True)

    return JsonResponse({
        'deleted': len(direct_ids) + len(group_ids) + len(request_ids),
    })


@require_http_methods(['POST'])
@_api_login_required
def request_action(request, request_id):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    action = body.get('action')
    if action not in ('accept', 'decline'):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    with transaction.atomic():
        message_request = MessageRequest.objects.select_for_update().filter(
            pk=request_id,
            recipient=request.user,
            status=MessageRequest.Status.PENDING,
        ).first()
        if message_request is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_request')},
                status=404,
            )

        if action == 'decline':
            message_request.status = MessageRequest.Status.DECLINED
            message_request.save(update_fields=['status', 'updated_at'])
            return JsonResponse({'status': 'declined'})

        if ProfileBlock.objects.filter(
            Q(blocker=message_request.sender, blocked=message_request.recipient)
            | Q(blocker=message_request.recipient, blocked=message_request.sender),
        ).exists():
            return JsonResponse(
                {'error': _text(request.user, 'chat_error_blocked')},
                status=404,
            )

        first_user, second_user = sorted(
            (message_request.sender, message_request.recipient),
            key=lambda user: user.pk,
        )
        conversation, _ = DirectConversation.objects.get_or_create(
            first_user=first_user,
            second_user=second_user,
        )
        now = timezone.now()
        for participant in (first_user, second_user):
            ConversationMember.objects.get_or_create(
                conversation=conversation,
                user=participant,
                defaults={'last_read_at': now, 'deleted_at': None},
            )
            ConversationMember.objects.filter(
                conversation=conversation,
                user=participant,
            ).update(deleted_at=None)

        opening = message_request.opening_message.strip()
        if opening:
            ChatMessage.objects.create(
                conversation=conversation,
                sender=message_request.sender,
                content=opening,
            )

        message_request.status = MessageRequest.Status.ACCEPTED
        message_request.conversation = conversation
        message_request.save(
            update_fields=['status', 'conversation', 'updated_at'],
        )

    return JsonResponse({
        'status': 'accepted',
        'conversation_id': str(conversation.pk),
    })


@require_http_methods(['GET', 'POST'])
@_api_login_required
def conversation_messages(request, conversation_id):
    conversation = _conversation_for_user(request.user, conversation_id)
    if conversation is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_conversation')},
            status=404,
        )

    if request.method == 'GET':
        messages = list(
            conversation.messages.select_related(
                'sender',
                'sender__profile',
            ).order_by(
                '-created_at',
                '-pk',
            )[:100],
        )
        ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
        ).update(last_read_at=timezone.now())
        messages.reverse()
        return JsonResponse({
            'conversation_id': str(conversation.pk),
            'messages': [
                _serialize_message(message, request.user)
                for message in messages
            ],
        })

    pending_request = MessageRequest.objects.filter(
        conversation=conversation,
        status=MessageRequest.Status.PENDING,
    ).select_related('sender', 'recipient').first()
    if pending_request:
        if request.user.pk != pending_request.sender_id:
            return JsonResponse(
                {'error': _text(request.user, 'chat_request_accept_first')},
                status=403,
            )
        sender_message_count = conversation.messages.filter(
            sender=request.user,
        ).count()
        if sender_message_count >= 3:
            return JsonResponse(
                {'error': _text(request.user, 'chat_request_limit')},
                status=403,
            )

    other_user_id = (
        conversation.second_user_id
        if conversation.first_user_id == request.user.pk
        else conversation.first_user_id
    )
    if ProfileBlock.objects.filter(
        Q(blocker_id=request.user.pk, blocked_id=other_user_id)
        | Q(blocker_id=other_user_id, blocked_id=request.user.pk),
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_error_blocked')},
            status=403,
        )

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    now = timezone.now()
    message = ChatMessage.objects.create(
        conversation=conversation,
        sender=request.user,
        content=content,
    )
    ConversationMember.objects.filter(
        conversation=conversation,
        user=request.user,
    ).update(last_read_at=now)
    conversation.updated_at = now
    conversation.save(update_fields=['updated_at'])

    message = ChatMessage.objects.select_related(
        'sender',
        'sender__profile',
    ).get(pk=message.pk)
    transaction.on_commit(
        lambda: _broadcast_message(conversation.pk, message),
    )
    payload = _serialize_message(message, request.user)
    return JsonResponse(payload, status=201)


@require_http_methods(['GET', 'POST'])
@_api_login_required
def group_messages(request, group_id):
    group = GroupConversation.objects.filter(
        pk=group_id,
        members__user=request.user,
        members__deleted_at__isnull=True,
    ).first()
    if group is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_group')},
            status=404,
        )

    if request.method == 'GET':
        messages = list(
            group.messages.select_related(
                'sender',
                'sender__profile',
            ).order_by(
                '-created_at',
                '-pk',
            )[:100],
        )
        GroupMember.objects.filter(
            group=group,
            user=request.user,
        ).update(last_read_at=timezone.now())
        messages.reverse()
        return JsonResponse({
            'group_id': str(group.pk),
            'messages': [
                _serialize_group_message(message, request.user)
                for message in messages
            ],
        })

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    message = GroupChatMessage.objects.create(
        group=group,
        sender=request.user,
        content=content,
    )
    now = timezone.now()
    GroupMember.objects.filter(group=group, user=request.user).update(
        last_read_at=now,
    )
    group.updated_at = now
    group.save(update_fields=['updated_at'])
    message = GroupChatMessage.objects.select_related(
        'sender',
        'sender__profile',
    ).get(pk=message.pk)
    transaction.on_commit(
        lambda: _broadcast_group_message(group.pk, message),
    )
    return JsonResponse(
        _serialize_group_message(message, request.user),
        status=201,
    )

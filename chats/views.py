import json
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

from users.models import Profile, ProfileNote
from users.profile_data import ACTIVE_LANGUAGES, PROFILE_THEMES
from users.translations import get_ui_text

from .models import (
    ChatMessage,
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
    if len(query) < 2:
        return JsonResponse({'results': []})

    profiles = Profile.objects.filter(
        public_profile=True,
    ).filter(
        Q(display_name__icontains=query)
        | Q(user__username__icontains=query),
    ).exclude(
        user=request.user,
    ).select_related(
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
        return JsonResponse({
            'status': 'pending',
            'request_id': existing.pk,
        })

    try:
        with transaction.atomic():
            message_request = MessageRequest.objects.create(
                sender=request.user,
                recipient=recipient,
                opening_message=opening_message,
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
        'status': 'pending',
        'request_id': message_request.pk,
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
    allowed_languages = {
        item['iso'] for item in ACTIVE_LANGUAGES if not item.get('bridge')
    } | {'general'}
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
                defaults={'last_read_at': now},
            )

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

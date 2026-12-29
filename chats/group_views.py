import uuid

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from lessons.language_catalog import (
    SUPPORTED_LANGUAGE_CODES,
    normalize_language_code,
)
from users.models import ProfileBlock, ProfileFollow
from users.profile_data import PROFILE_THEMES

from .api_common import (
    MAX_MESSAGE_LENGTH,
    _broadcast_group_message_edit,
    _broadcast_message_deletions,
    _selected_message_ids,
    _with_group_delivery_counts,
)
from .models import GroupChatMessage, GroupConversation, GroupMember
from .api_common import (
    _api_login_required,
    _broadcast_group_message,
    _chat_message_page,
    _json_body,
    _serialize_group_message,
    _text,
)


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
        page = _chat_message_page(
            _with_group_delivery_counts(
                group.messages.select_related(
                    'sender',
                    'sender__profile',
                ),
            ),
            request.GET.get('before', ''),
        )
        if page is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_invalid')},
                status=400,
            )
        GroupMember.objects.filter(
            group=group,
            user=request.user,
        ).update(last_read_at=timezone.now())
        return JsonResponse({
            'group_id': str(group.pk),
            'messages': [
                _serialize_group_message(message, request.user)
                for message in page['messages']
            ],
            'has_more': page['has_more'],
            'next_before': page['next_before'],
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

    raw_client_message_id = body.get('client_message_id')
    try:
        client_message_id = (
            uuid.UUID(raw_client_message_id)
            if isinstance(raw_client_message_id, str)
            else None
        )
    except ValueError:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    if raw_client_message_id is not None and client_message_id is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    if client_message_id is not None:
        existing_message = _with_group_delivery_counts(
            GroupChatMessage.objects.select_related(
                'sender',
                'sender__profile',
            ).filter(
                group=group,
                sender=request.user,
                client_message_id=client_message_id,
            ),
        ).first()
        if existing_message:
            return JsonResponse(
                _serialize_group_message(existing_message, request.user),
            )

    if client_message_id is None:
        message = GroupChatMessage.objects.create(
            group=group,
            sender=request.user,
            content=content,
        )
        created = True
    else:
        message, created = GroupChatMessage.objects.get_or_create(
            group=group,
            sender=request.user,
            client_message_id=client_message_id,
            defaults={'content': content},
        )
    now = timezone.now()
    GroupMember.objects.filter(group=group, user=request.user).update(
        last_read_at=now,
    )
    if created:
        group.updated_at = now
        group.save(update_fields=['updated_at'])
    message = _with_group_delivery_counts(
        GroupChatMessage.objects.select_related(
            'sender',
            'sender__profile',
        ).filter(pk=message.pk),
    ).get()
    if created:
        transaction.on_commit(
            lambda: _broadcast_group_message(group.pk, message),
        )
    return JsonResponse(
        _serialize_group_message(message, request.user),
        status=201 if created else 200,
    )


@require_http_methods(['PATCH'])
@_api_login_required
def edit_group_message(request, group_id, message_id):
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

    message = GroupChatMessage.objects.select_related(
        'sender',
        'sender__profile',
    ).filter(
        pk=message_id,
        group=group,
    ).first()
    if message is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=404,
        )
    if message.sender_id != request.user.pk or message.is_system:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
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

    message.content = content
    message.is_edited = True
    message.save(update_fields=['content', 'is_edited', 'updated_at'])
    transaction.on_commit(
        lambda: _broadcast_group_message_edit(group.pk, message),
    )
    message = _with_group_delivery_counts(
        GroupChatMessage.objects.select_related(
            'sender',
            'sender__profile',
        ).filter(pk=message.pk),
    ).get()
    return JsonResponse(_serialize_group_message(message, request.user))


@require_http_methods(['POST'])
@_api_login_required
def delete_group_messages(request, group_id):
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

    message_ids = _selected_message_ids(request)
    if message_ids is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    with transaction.atomic():
        messages = list(
            GroupChatMessage.objects.select_for_update().filter(
                group=group,
                pk__in=message_ids,
            ),
        )
        if len(messages) != len(message_ids):
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_invalid')},
                status=404,
            )
        if any(
            message.sender_id != request.user.pk or message.is_system
            for message in messages
        ):
            return JsonResponse(
                {'error': _text(request.user, 'chat_delete_own_messages_only')},
                status=403,
            )

        GroupChatMessage.objects.filter(pk__in=message_ids).delete()
        transaction.on_commit(
            lambda: _broadcast_message_deletions(
                f'group_{group.pk.hex}',
                sorted(message_ids),
            ),
        )

    return JsonResponse({'deleted': len(message_ids)})

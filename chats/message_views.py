import uuid
from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_http_methods

from users.models import ProfileBlock, ProfileNote

from .api_common import (
    MAX_MESSAGE_LENGTH,
    _api_login_required,
    _broadcast_message,
    _broadcast_message_deletions,
    _broadcast_message_edit,
    _chat_message_page,
    _conversation_for_user,
    _json_body,
    _serialize_message,
    _selected_message_ids,
    _text,
)
from .models import (
    ChatMessage,
    ConversationMember,
    GroupMember,
    MessageRequest,
)
from .selectors import get_unread_counts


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
        page = _chat_message_page(
            conversation.messages.select_related(
                'sender',
                'sender__profile',
            ),
            request.GET.get('before', ''),
        )
        if page is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_invalid')},
                status=400,
            )
        ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
        ).update(last_read_at=timezone.now())
        return JsonResponse({
            'conversation_id': str(conversation.pk),
            'messages': [
                _serialize_message(message, request.user)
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
        existing_message = ChatMessage.objects.select_related(
            'sender',
            'sender__profile',
        ).filter(
            conversation=conversation,
            sender=request.user,
            client_message_id=client_message_id,
        ).first()
        if existing_message:
            return JsonResponse(
                _serialize_message(existing_message, request.user),
            )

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

    now = timezone.now()
    if client_message_id is None:
        message = ChatMessage.objects.create(
            conversation=conversation,
            sender=request.user,
            content=content,
        )
        created = True
    else:
        message, created = ChatMessage.objects.get_or_create(
            conversation=conversation,
            sender=request.user,
            client_message_id=client_message_id,
            defaults={'content': content},
        )
    ConversationMember.objects.filter(
        conversation=conversation,
        user=request.user,
    ).update(last_read_at=now)
    if created:
        conversation.updated_at = now
        conversation.save(update_fields=['updated_at'])

    message = ChatMessage.objects.select_related(
        'sender',
        'sender__profile',
    ).get(pk=message.pk)
    if created:
        transaction.on_commit(
            lambda: _broadcast_message(conversation.pk, message),
        )
    payload = _serialize_message(message, request.user)
    return JsonResponse(payload, status=201 if created else 200)


@require_http_methods(['PATCH'])
@_api_login_required
def edit_message(request, conversation_id, message_id):
    conversation = _conversation_for_user(request.user, conversation_id)
    if conversation is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_conversation')},
            status=404,
        )

    message = ChatMessage.objects.select_related(
        'sender',
        'sender__profile',
    ).filter(
        pk=message_id,
        conversation=conversation,
    ).first()
    if message is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=404,
        )
    if message.sender_id != request.user.pk:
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
        lambda: _broadcast_message_edit(conversation.pk, message),
    )
    return JsonResponse(_serialize_message(message, request.user))


@require_http_methods(['POST'])
@_api_login_required
def delete_messages(request, conversation_id):
    conversation = _conversation_for_user(request.user, conversation_id)
    if conversation is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_conversation')},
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
            ChatMessage.objects.select_for_update().filter(
                conversation=conversation,
                pk__in=message_ids,
            ),
        )
        if len(messages) != len(message_ids):
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_invalid')},
                status=404,
            )
        if any(message.sender_id != request.user.pk for message in messages):
            return JsonResponse(
                {'error': _text(request.user, 'chat_delete_own_messages_only')},
                status=403,
            )

        ChatMessage.objects.filter(pk__in=message_ids).delete()
        transaction.on_commit(
            lambda: _broadcast_message_deletions(
                f'chat_{conversation.pk.hex}',
                sorted(message_ids),
            ),
        )

    return JsonResponse({'deleted': len(message_ids)})

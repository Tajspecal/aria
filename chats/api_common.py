import json
from functools import wraps

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Count, IntegerField, OuterRef, Q, Subquery
from django.http import JsonResponse

from users.models import Profile
from users.translations import get_ui_text

from .models import DirectConversation, GroupMember

MAX_MESSAGE_LENGTH = 2000
CHAT_MESSAGES_PAGE_SIZE = 10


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


def _selected_message_ids(request):
    body = _json_body(request)
    raw_ids = body.get('message_ids') if body is not None else None
    if (
        not isinstance(raw_ids, list)
        or not raw_ids
        or any(type(message_id) is not int or message_id < 1 for message_id in raw_ids)
        or len(set(raw_ids)) != len(raw_ids)
    ):
        return None
    return set(raw_ids)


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
        'updated_at': message.updated_at.isoformat(),
        'is_edited': message.is_edited,
    }
    if message.client_message_id:
        data['client_message_id'] = str(message.client_message_id)
    if viewer is not None:
        data['is_mine'] = message.sender_id == viewer.pk
        if message.sender_id == viewer.pk:
            data['delivery_status'] = (
                'delivered' if message.delivered_at else 'sent'
            )
    return data


def _serialize_group_message(message, viewer):
    data = {
        'id': message.pk,
        'sender_id': message.sender_id,
        'sender_name': _display_name(message.sender) if message.sender else '',
        'content': message.content,
        'created_at': message.created_at.isoformat(),
        'updated_at': message.updated_at.isoformat(),
        'is_edited': message.is_edited,
        'is_mine': message.sender_id == viewer.pk,
        'is_system': message.is_system,
        'is_group': True,
    }
    if message.client_message_id:
        data['client_message_id'] = str(message.client_message_id)
    if message.sender_id == viewer.pk:
        recipient_count = getattr(message, 'recipient_count', 0) or 0
        delivered_count = getattr(message, 'delivered_count', 0)
        data['delivery_status'] = (
            'delivered'
            if recipient_count and delivered_count >= recipient_count
            else 'sent'
        )
    return data


def _with_group_delivery_counts(queryset):
    eligible_recipients = GroupMember.objects.filter(
        group_id=OuterRef('group_id'),
        joined_at__lte=OuterRef('created_at'),
        deleted_at__isnull=True,
    ).exclude(
        user_id=OuterRef('sender_id'),
    ).order_by().values(
        'group_id',
    ).annotate(
        recipient_count=Count('pk'),
    ).values(
        'recipient_count',
    )[:1]
    return queryset.annotate(
        delivered_count=Count('deliveries__pk', distinct=True),
        recipient_count=Subquery(
            eligible_recipients,
            output_field=IntegerField(),
        ),
    )


def _chat_message_page(queryset, before_id=''):
    if before_id:
        try:
            before_id = int(before_id)
        except (TypeError, ValueError):
            return None
        cursor = queryset.filter(pk=before_id).values('pk', 'created_at').first()
        if cursor is None:
            return None
        queryset = queryset.filter(
            Q(created_at__lt=cursor['created_at'])
            | Q(
                created_at=cursor['created_at'],
                pk__lt=cursor['pk'],
            ),
        )

    messages = list(
        queryset.order_by('-created_at', '-pk')[:CHAT_MESSAGES_PAGE_SIZE + 1],
    )
    has_more = len(messages) > CHAT_MESSAGES_PAGE_SIZE
    messages = messages[:CHAT_MESSAGES_PAGE_SIZE]
    next_before = messages[-1].pk if has_more else None
    messages.reverse()
    return {
        'messages': messages,
        'has_more': has_more,
        'next_before': next_before,
    }


def _broadcast_message(conversation_id, message):
    async_to_sync(get_channel_layer().group_send)(
        f'chat_{conversation_id.hex}',
        {
            'type': 'chat.message',
            'message': _serialize_message(message),
        },
    )


def _broadcast_message_edit(conversation_id, message):
    payload = _serialize_message(message)
    payload['type'] = 'message_updated'
    async_to_sync(get_channel_layer().group_send)(
        f'chat_{conversation_id.hex}',
        {
            'type': 'chat.message',
            'message': payload,
        },
    )


def _broadcast_message_deletions(channel_name, message_ids):
    async_to_sync(get_channel_layer().group_send)(
        channel_name,
        {
            'type': 'chat.message',
            'message': {
                'type': 'messages_deleted',
                'message_ids': message_ids,
            },
        },
    )


def _broadcast_direct_delivery(conversation_id, message_id):
    async_to_sync(get_channel_layer().group_send)(
        f'chat_{conversation_id.hex}',
        {
            'type': 'chat.delivery',
            'message_id': message_id,
            'delivered': True,
        },
    )


def _broadcast_group_delivery(group_id, message_id):
    async_to_sync(get_channel_layer().group_send)(
        f'group_{group_id.hex}',
        {
            'type': 'chat.delivery',
            'message_id': message_id,
            'delivered': True,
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


def _broadcast_group_message_edit(group_id, message):
    payload = _serialize_group_message(message, message.sender)
    payload['type'] = 'message_updated'
    async_to_sync(get_channel_layer().group_send)(
        f'group_{group_id.hex}',
        {
            'type': 'chat.message',
            'message': payload,
        },
    )

import json
from functools import wraps

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db.models import Q
from django.http import JsonResponse

from users.models import Profile
from interface.translations import get_ui_text

from .models import DirectConversation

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

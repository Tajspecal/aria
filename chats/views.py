from .api_common import (
    MAX_MESSAGE_LENGTH,
    _api_login_required,
    _broadcast_group_message,
    _broadcast_message,
    _conversation_for_user,
    _display_name,
    _json_body,
    _language_for,
    _serialize_group_message,
    _serialize_message,
    _text,
)
from .channel_views import (
    channel_subscription_toggle as _channel_subscription_toggle,
    create_channel_comment as _create_channel_comment,
    create_channel_post as _create_channel_post,
)
from .group_views import (
    add_group_members as _add_group_members,
    create_group as _create_group,
    delete_group_messages as _delete_group_messages,
    edit_group_message as _edit_group_message,
    group_messages as _group_messages,
    leave_group as _leave_group,
)
from .message_views import (
    conversation_messages as _conversation_messages,
    delete_chats as _delete_chats,
    delete_messages as _delete_messages,
    delete_note as _delete_note,
    edit_message as _edit_message,
    publish_note as _publish_note,
    unread_counts as _unread_counts,
)
from .request_views import (
    create_message_request as _create_message_request,
    request_action as _request_action,
    search_users as _search_users,
)


@_api_login_required
def search_users(request):
    return _search_users(request)


@_api_login_required
def create_message_request(request):
    return _create_message_request(request)


@_api_login_required
def request_action(request, request_id):
    return _request_action(request, request_id)


@_api_login_required
def create_group(request):
    return _create_group(request)


@_api_login_required
def add_group_members(request, group_id):
    return _add_group_members(request, group_id)


@_api_login_required
def leave_group(request, group_id):
    return _leave_group(request, group_id)


@_api_login_required
def group_messages(request, group_id):
    return _group_messages(request, group_id)


@_api_login_required
def edit_group_message(request, group_id, message_id):
    return _edit_group_message(request, group_id, message_id)


@_api_login_required
def delete_group_messages(request, group_id):
    return _delete_group_messages(request, group_id)


@_api_login_required
def conversation_messages(request, conversation_id):
    return _conversation_messages(request, conversation_id)


@_api_login_required
def edit_message(request, conversation_id, message_id):
    return _edit_message(request, conversation_id, message_id)


@_api_login_required
def delete_messages(request, conversation_id):
    return _delete_messages(request, conversation_id)


@_api_login_required
def unread_counts(request):
    return _unread_counts(request)


@_api_login_required
def delete_chats(request):
    return _delete_chats(request)


@_api_login_required
def publish_note(request):
    return _publish_note(request)


@_api_login_required
def delete_note(request):
    return _delete_note(request)


@_api_login_required
def create_channel_post(request, channel_id):
    return _create_channel_post(request, channel_id)


@_api_login_required
def create_channel_comment(request, channel_id, post_id):
    return _create_channel_comment(request, channel_id, post_id)


@_api_login_required
def channel_subscription_toggle(request, channel_id):
    return _channel_subscription_toggle(request, channel_id)


__all__ = [
    'MAX_MESSAGE_LENGTH',
    '_api_login_required',
    '_broadcast_group_message',
    '_broadcast_message',
    '_conversation_for_user',
    '_display_name',
    '_json_body',
    '_language_for',
    '_serialize_group_message',
    '_serialize_message',
    '_text',
    'add_group_members',
    'channel_subscription_toggle',
    'conversation_messages',
    'create_channel_comment',
    'create_channel_post',
    'create_group',
    'create_message_request',
    'delete_chats',
    'delete_note',
    'edit_group_message',
    'edit_message',
    'group_messages',
    'leave_group',
    'publish_note',
    'request_action',
    'search_users',
    'unread_counts',
]

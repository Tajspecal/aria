from django.urls import path

from . import views as chat_views


app_name = 'chats'

urlpatterns = [
    path('api/unread/', chat_views.unread_counts, name='unread-counts'),
    path('api/users/', chat_views.search_users, name='search-users'),
    path('api/groups/', chat_views.create_group, name='create-group'),
    path(
        'api/groups/<uuid:group_id>/members/',
        chat_views.add_group_members,
        name='add-group-members',
    ),
    path(
        'api/groups/<uuid:group_id>/leave/',
        chat_views.leave_group,
        name='leave-group',
    ),
    path('api/delete/', chat_views.delete_chats, name='delete-chats'),
    path(
        'api/channels/<str:channel_id>/posts/<str:post_id>/comments/',
        chat_views.create_channel_comment,
        name='create-channel-comment',
    ),
    path(
        'api/channels/<str:channel_id>/posts/',
        chat_views.create_channel_post,
        name='create-channel-post',
    ),
    path(
        'api/channels/<str:channel_id>/subscription/',
        chat_views.channel_subscription_toggle,
        name='channel-subscription',
    ),
    path('api/notes/', chat_views.publish_note, name='publish-note'),
    path('api/notes/delete/', chat_views.delete_note, name='delete-note'),
    path(
        'api/groups/<uuid:group_id>/messages/',
        chat_views.group_messages,
        name='group-messages',
    ),
    path(
        'api/groups/<uuid:group_id>/messages/delete/',
        chat_views.delete_group_messages,
        name='delete-group-messages',
    ),
    path(
        'api/groups/<uuid:group_id>/messages/<int:message_id>/',
        chat_views.edit_group_message,
        name='edit-group-message',
    ),
    path(
        'api/requests/',
        chat_views.create_message_request,
        name='create-request',
    ),
    path(
        'api/requests/<int:request_id>/',
        chat_views.request_action,
        name='request-action',
    ),
    path(
        'api/conversations/<uuid:conversation_id>/messages/',
        chat_views.conversation_messages,
        name='messages',
    ),
    path(
        'api/conversations/<uuid:conversation_id>/messages/delete/',
        chat_views.delete_messages,
        name='delete-messages',
    ),
    path(
        'api/conversations/<uuid:conversation_id>/messages/<int:message_id>/',
        chat_views.edit_message,
        name='edit-message',
    ),
]

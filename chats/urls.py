from django.urls import path

from . import channel_views, group_views, message_views, request_views


app_name = 'chats'

urlpatterns = [
    path('api/unread/', message_views.unread_counts, name='unread-counts'),
    path('api/users/', request_views.search_users, name='search-users'),
    path('api/groups/', group_views.create_group, name='create-group'),
    path(
        'api/groups/<uuid:group_id>/members/',
        group_views.add_group_members,
        name='add-group-members',
    ),
    path(
        'api/groups/<uuid:group_id>/leave/',
        group_views.leave_group,
        name='leave-group',
    ),
    path('api/delete/', message_views.delete_chats, name='delete-chats'),
    path(
        'api/channels/<str:channel_id>/posts/<str:post_id>/comments/',
        channel_views.create_channel_comment,
        name='create-channel-comment',
    ),
    path(
        'api/channels/<str:channel_id>/posts/',
        channel_views.create_channel_post,
        name='create-channel-post',
    ),
    path(
        'api/channels/<str:channel_id>/subscription/',
        channel_views.channel_subscription_toggle,
        name='channel-subscription',
    ),
    path('api/notes/', message_views.publish_note, name='publish-note'),
    path('api/notes/delete/', message_views.delete_note, name='delete-note'),
    path(
        'api/groups/<uuid:group_id>/messages/',
        group_views.group_messages,
        name='group-messages',
    ),
    path(
        'api/requests/',
        request_views.create_message_request,
        name='create-request',
    ),
    path(
        'api/requests/<int:request_id>/',
        request_views.request_action,
        name='request-action',
    ),
    path(
        'api/conversations/<uuid:conversation_id>/messages/',
        message_views.conversation_messages,
        name='messages',
    ),
]

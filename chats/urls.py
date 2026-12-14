from django.urls import path

from . import views


app_name = 'chats'

urlpatterns = [
    path('api/unread/', views.unread_counts, name='unread-counts'),
    path('api/users/', views.search_users, name='search-users'),
    path('api/groups/', views.create_group, name='create-group'),
    path(
        'api/groups/<uuid:group_id>/members/',
        views.add_group_members,
        name='add-group-members',
    ),
    path(
        'api/groups/<uuid:group_id>/leave/',
        views.leave_group,
        name='leave-group',
    ),
    path('api/delete/', views.delete_chats, name='delete-chats'),
    path(
        'api/channels/<str:channel_id>/posts/<str:post_id>/comments/',
        views.create_channel_comment,
        name='create-channel-comment',
    ),
    path(
        'api/channels/<str:channel_id>/posts/',
        views.create_channel_post,
        name='create-channel-post',
    ),
    path('api/channels/<str:channel_id>/subscription/', views.channel_subscription_toggle, name='channel-subscription'),
    path('api/notes/', views.publish_note, name='publish-note'),
    path('api/notes/delete/', views.delete_note, name='delete-note'),
    path(
        'api/groups/<uuid:group_id>/messages/',
        views.group_messages,
        name='group-messages',
    ),
    path('api/requests/', views.create_message_request, name='create-request'),
    path(
        'api/requests/<int:request_id>/',
        views.request_action,
        name='request-action',
    ),
    path(
        'api/conversations/<uuid:conversation_id>/messages/',
        views.conversation_messages,
        name='messages',
    ),
]

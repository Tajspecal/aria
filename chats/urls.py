from django.urls import path

from . import views


app_name = 'chats'

urlpatterns = [
    path('api/users/', views.search_users, name='search-users'),
    path('api/groups/', views.create_group, name='create-group'),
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

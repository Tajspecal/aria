from django.urls import path

from .consumers import DirectConversationConsumer, GroupConversationConsumer


websocket_urlpatterns = [
    path(
        'ws/chats/<uuid:conversation_id>/',
        DirectConversationConsumer.as_asgi(),
    ),
    path(
        'ws/chats/groups/<uuid:group_id>/',
        GroupConversationConsumer.as_asgi(),
    ),
]

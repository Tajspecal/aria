from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.db.models import Q
from django.utils import timezone

from .models import (
    ConversationMember,
    DirectConversation,
    GroupConversation,
    GroupMember,
)


class DirectConversationConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope['user']
        if not user.is_authenticated:
            await self.close(code=4401)
            return

        self.conversation_id = self.scope['url_route']['kwargs']['conversation_id']
        if not await self._is_member(user.pk, self.conversation_id):
            await self.close(code=4403)
            return

        self.group_name = f'chat_{self.conversation_id.hex}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name,
            )

    async def receive_json(self, content, **kwargs):
        await self.close(code=4400)

    async def chat_message(self, event):
        user = self.scope['user']
        if not await self._is_member(user.pk, self.conversation_id):
            await self.close(code=4403)
            return
        message = event['message']
        if message.get('sender_id') != user.pk:
            await self._mark_read(user.pk)
        await self.send_json(message)

    @database_sync_to_async
    def _is_member(self, user_id, conversation_id):
        conversation = DirectConversation.objects.filter(
            pk=conversation_id,
        ).filter(
            Q(first_user_id=user_id) | Q(second_user_id=user_id),
        ).first()
        return conversation is not None

    @database_sync_to_async
    def _mark_read(self, user_id):
        ConversationMember.objects.filter(
            conversation_id=self.conversation_id,
            user_id=user_id,
        ).update(last_read_at=timezone.now())


class GroupConversationConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope['user']
        if not user.is_authenticated:
            await self.close(code=4401)
            return

        self.group_id = self.scope['url_route']['kwargs']['group_id']
        if not await self._is_member(user.pk, self.group_id):
            await self.close(code=4403)
            return

        self.group_name = f'group_{self.group_id.hex}'
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, 'group_name'):
            await self.channel_layer.group_discard(
                self.group_name,
                self.channel_name,
            )

    async def receive_json(self, content, **kwargs):
        await self.close(code=4400)

    async def chat_message(self, event):
        message = event['message']
        if message.get('sender_id') != self.scope['user'].pk:
            await self._mark_read(self.scope['user'].pk)
        await self.send_json(message)

    @database_sync_to_async
    def _is_member(self, user_id, group_id):
        return GroupConversation.objects.filter(
            pk=group_id,
            members__user_id=user_id,
            members__deleted_at__isnull=True,
        ).exists()

    @database_sync_to_async
    def _mark_read(self, user_id):
        GroupMember.objects.filter(
            group_id=self.group_id,
            user_id=user_id,
            deleted_at__isnull=True,
        ).update(last_read_at=timezone.now())

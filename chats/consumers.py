from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.db.models import Q
from django.utils import timezone

from .models import (
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupChatMessage,
    GroupConversation,
    GroupMember,
    GroupMessageDelivery,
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
        if not isinstance(content, dict) or content.get('type') != 'delivered':
            await self.close(code=4400)
            return
        try:
            message_id = int(content.get('message_id'))
        except (TypeError, ValueError):
            await self.close(code=4400)
            return
        if message_id < 1:
            await self.close(code=4400)
            return
        if await self._mark_delivered(self.scope['user'].pk, message_id):
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'chat.delivery',
                    'message_id': message_id,
                    'delivered': True,
                },
            )

    async def chat_message(self, event):
        user = self.scope['user']
        if not await self._is_member(user.pk, self.conversation_id):
            await self.close(code=4403)
            return
        message = event['message']
        if message.get('sender_id') != user.pk:
            await self._mark_read(user.pk)
        await self.send_json(message)

    async def chat_delivery(self, event):
        await self.send_json({
            'type': 'delivery',
            'message_id': event['message_id'],
            'delivered': event['delivered'],
        })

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

    @database_sync_to_async
    def _mark_delivered(self, user_id, message_id):
        return ChatMessage.objects.filter(
            pk=message_id,
            conversation_id=self.conversation_id,
            delivered_at__isnull=True,
            conversation__members__user_id=user_id,
            conversation__members__deleted_at__isnull=True,
        ).exclude(
            sender_id=user_id,
        ).update(
            delivered_at=timezone.now(),
        ) > 0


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
        if not isinstance(content, dict) or content.get('type') != 'delivered':
            await self.close(code=4400)
            return
        try:
            message_id = int(content.get('message_id'))
        except (TypeError, ValueError):
            await self.close(code=4400)
            return
        if message_id < 1:
            await self.close(code=4400)
            return
        if await self._mark_delivered(self.scope['user'].pk, message_id):
            await self.channel_layer.group_send(
                self.group_name,
                {
                    'type': 'chat.delivery',
                    'message_id': message_id,
                    'delivered': True,
                },
            )

    async def chat_message(self, event):
        message = event['message']
        if message.get('sender_id') != self.scope['user'].pk:
            await self._mark_read(self.scope['user'].pk)
        await self.send_json(message)

    async def chat_delivery(self, event):
        await self.send_json({
            'type': 'delivery',
            'message_id': event['message_id'],
            'delivered': event['delivered'],
        })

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

    @database_sync_to_async
    def _mark_delivered(self, user_id, message_id):
        message = GroupChatMessage.objects.filter(
            pk=message_id,
            group_id=self.group_id,
        ).exclude(
            sender_id=user_id,
        ).first()
        if message is None or message.sender_id is None:
            return False
        if not GroupMember.objects.filter(
            group_id=self.group_id,
            user_id=user_id,
            deleted_at__isnull=True,
            joined_at__lte=message.created_at,
        ).exists():
            return False

        _, created = GroupMessageDelivery.objects.get_or_create(
            message=message,
            user_id=user_id,
        )
        if not created:
            return False
        recipient_count = GroupMember.objects.filter(
            group_id=self.group_id,
            joined_at__lte=message.created_at,
            deleted_at__isnull=True,
        ).exclude(
            user_id=message.sender_id,
        ).count()
        delivered_count = GroupMessageDelivery.objects.filter(
            message=message,
        ).count()
        return recipient_count > 0 and delivered_count >= recipient_count

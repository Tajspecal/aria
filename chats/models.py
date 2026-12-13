import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.utils import timezone


class DirectConversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    first_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='direct_conversations_first',
    )
    second_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='direct_conversations_second',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ('-updated_at',)
        constraints = [
            models.UniqueConstraint(
                fields=('first_user', 'second_user'),
                name='unique_direct_conversation_pair',
            ),
            models.CheckConstraint(
                condition=Q(first_user__lt=F('second_user')),
                name='direct_conversation_users_ordered',
            ),
        ]

    def __str__(self):
        return f'Direct conversation {self.pk}'


class ConversationMember(models.Model):
    conversation = models.ForeignKey(
        DirectConversation,
        on_delete=models.CASCADE,
        related_name='members',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='conversation_memberships',
    )
    joined_at = models.DateTimeField(auto_now_add=True)
    last_read_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('conversation', 'user'),
                name='unique_conversation_member',
            ),
        ]


class ChatMessage(models.Model):
    conversation = models.ForeignKey(
        DirectConversation,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_chat_messages',
    )
    content = models.CharField(max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ('created_at', 'id')
        indexes = [
            models.Index(
                fields=('conversation', 'created_at', 'id'),
                name='chat_message_order_idx',
            ),
        ]

    def __str__(self):
        return f'Message {self.pk} in {self.conversation_id}'


class MessageRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACCEPTED = 'accepted', 'Accepted'
        DECLINED = 'declined', 'Declined'

    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_message_requests',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_message_requests',
    )
    opening_message = models.CharField(max_length=2000)
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
    )
    conversation = models.ForeignKey(
        DirectConversation,
        on_delete=models.SET_NULL,
        related_name='accepted_requests',
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    hidden_for_sender = models.BooleanField(default=False)
    hidden_for_recipient = models.BooleanField(default=False)

    class Meta:
        ordering = ('-created_at',)
        constraints = [
            models.CheckConstraint(
                condition=~Q(sender=F('recipient')),
                name='message_request_users_differ',
            ),
            models.UniqueConstraint(
                fields=('sender', 'recipient'),
                condition=Q(status='pending'),
                name='unique_pending_message_request',
            ),
        ]

    def __str__(self):
        return f'Message request {self.pk}: {self.sender_id} -> {self.recipient_id}'


class GroupConversation(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    creator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_chat_groups',
    )
    name = models.CharField(max_length=40)
    description = models.CharField(max_length=200, blank=True)
    language = models.CharField(max_length=10, default='general')
    theme_index = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ('-updated_at',)

    def __str__(self):
        return self.name


class GroupMember(models.Model):
    class Role(models.TextChoices):
        OWNER = 'owner', 'Owner'
        ADMIN = 'admin', 'Admin'
        MEMBER = 'member', 'Member'

    group = models.ForeignKey(
        GroupConversation,
        on_delete=models.CASCADE,
        related_name='members',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='chat_group_memberships',
    )
    role = models.CharField(
        max_length=10,
        choices=Role.choices,
        default=Role.MEMBER,
    )
    joined_at = models.DateTimeField(auto_now_add=True)
    last_read_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('group', 'user'),
                name='unique_chat_group_member',
            ),
        ]


class GroupChatMessage(models.Model):
    group = models.ForeignKey(
        GroupConversation,
        on_delete=models.CASCADE,
        related_name='messages',
    )
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_group_chat_messages',
        null=True,
        blank=True,
    )
    content = models.CharField(max_length=2000)
    is_system = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ('created_at', 'id')
        indexes = [
            models.Index(
                fields=('group', 'created_at', 'id'),
                name='group_message_order_idx',
            ),
        ]

    def __str__(self):
        return f'Group message {self.pk} in {self.group_id}'


class ChannelComment(models.Model):
    channel_id = models.CharField(max_length=20)
    post_id = models.CharField(max_length=32)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='channel_comments',
    )
    content = models.CharField(max_length=1000)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ('created_at', 'pk')
        indexes = [
            models.Index(
                fields=('channel_id', 'post_id', 'created_at'),
                name='channel_comment_order_idx',
            ),
        ]

    def __str__(self):
        return f'Comment on {self.channel_id}/{self.post_id}'

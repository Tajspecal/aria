import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q
from django.utils import timezone


def generate_channel_id():
    return f'ch_{uuid.uuid4().hex[:12]}'


def generate_channel_post_id():
    return uuid.uuid4().hex


CHANNEL_COUNTRY_CHOICES = (
    ('TJ', 'Таджикистан'),
    ('IR', 'Иран'),
    ('AF', 'Афганистан'),
    ('RU', 'Россия'),
    ('UZ', 'Узбекистан'),
    ('KZ', 'Казахстан'),
    ('KG', 'Кыргызстан'),
    ('DE', 'Германия'),
    ('US', 'США'),
    ('OTHER', 'Другая страна'),
)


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
        indexes = [
            models.Index(
                fields=('conversation', 'user', 'deleted_at'),
                name='conversation_member_lookup_idx',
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
    client_message_id = models.UUIDField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_edited = models.BooleanField(default=False)

    class Meta:
        ordering = ('created_at', 'id')
        indexes = [
            models.Index(
                fields=('conversation', 'created_at', 'id'),
                name='chat_message_order_idx',
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=('conversation', 'sender', 'client_message_id'),
                condition=Q(client_message_id__isnull=False),
                name='unique_direct_client_message',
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
    recipient_read_at = models.DateTimeField(null=True, blank=True, db_index=True)
    hidden_for_sender = models.BooleanField(default=False)
    hidden_for_recipient = models.BooleanField(default=False)

    class Meta:
        ordering = ('-created_at',)
        indexes = [
            models.Index(
                fields=('recipient', 'status', 'hidden_for_recipient', 'recipient_read_at'),
                name='message_request_inbox_idx',
            ),
            models.Index(
                fields=('sender', 'status', 'hidden_for_sender'),
                name='message_request_sent_idx',
            ),
        ]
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
        indexes = [
            models.Index(
                fields=('group', 'user', 'deleted_at'),
                name='group_member_lookup_idx',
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
    client_message_id = models.UUIDField(null=True, blank=True)
    is_system = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_edited = models.BooleanField(default=False)

    class Meta:
        ordering = ('created_at', 'id')
        indexes = [
            models.Index(
                fields=('group', 'created_at', 'id'),
                name='group_message_order_idx',
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=('group', 'sender', 'client_message_id'),
                condition=Q(client_message_id__isnull=False),
                name='unique_group_client_message',
            ),
        ]

    def __str__(self):
        return f'Group message {self.pk} in {self.group_id}'


class GroupMessageDelivery(models.Model):
    message = models.ForeignKey(
        GroupChatMessage,
        on_delete=models.CASCADE,
        related_name='deliveries',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='delivered_group_messages',
    )
    delivered_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('message', 'user'),
                name='unique_group_message_delivery',
            ),
        ]


class Channel(models.Model):
    id = models.CharField(
        primary_key=True,
        max_length=20,
        default=generate_channel_id,
        editable=False,
    )
    name = models.CharField(max_length=100)
    handle = models.SlugField(max_length=32, unique=True)
    language = models.CharField(max_length=10)
    country_code = models.CharField(
        max_length=5,
        choices=CHANNEL_COUNTRY_CHOICES,
        blank=True,
    )
    initial = models.CharField(max_length=5, blank=True)
    description_ru = models.CharField(max_length=2000, blank=True)
    description_tg = models.CharField(max_length=2000, blank=True)
    description_en = models.CharField(max_length=2000, blank=True)
    description_fa = models.CharField(max_length=2000, blank=True)
    administrator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name='managed_channels',
        null=True,
        blank=True,
    )
    gradient = models.CharField(
        max_length=100,
        default='linear-gradient(150deg, #35BDF8, #5865F2, #7E42F5)',
    )
    verified = models.BooleanField(default=False)
    online = models.BooleanField(default=True)
    unread = models.BooleanField(default=False)
    subscriber_count = models.PositiveIntegerField(default=0)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('sort_order', 'name')
        verbose_name = 'Канал'
        verbose_name_plural = 'Каналы'

    def __str__(self):
        return self.name


class ChannelPost(models.Model):
    channel = models.ForeignKey(
        Channel,
        on_delete=models.CASCADE,
        related_name='posts',
    )
    post_id = models.CharField(
        max_length=32,
        default=generate_channel_post_id,
    )
    sender = models.CharField(max_length=100, default='Модератор')
    text = models.TextField()
    views = models.PositiveIntegerField(default=0)
    demo_comments = models.JSONField(default=list, blank=True, editable=False)
    published_at = models.DateTimeField(default=timezone.now, db_index=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ('published_at', 'pk')
        indexes = [
            models.Index(
                fields=('channel', 'is_published', 'published_at'),
                name='channel_post_feed_idx',
            ),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=('channel', 'post_id'),
                name='unique_channel_post_id',
            ),
        ]
        verbose_name = 'Публикация канала'
        verbose_name_plural = 'Публикации каналов'

    def __str__(self):
        return f'{self.channel.name}: {self.text[:50]}'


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

from django.conf import settings
from django.db import models
from django.db.models import F, Q


class Profile(models.Model):
    COUNTRY_CHOICES = [
        ('TJ', 'Таджикистан'),
        ('IR', 'Иран'),
        ('AF', 'Афганистан'),
        ('RU', 'Россия'),
        ('UZ', 'Узбекистан'),
        ('KZ', 'Казахстан'),
        ('KG', 'Кыргызстан'),
        ('DE', 'Германия'),
        ('US', 'США'),
        ('OTHER', 'Другая'),
        ('NONE', 'Не указана'),
    ]
    LANGUAGE_CHOICES = [
        ('ru', 'Русский'),
        ('tg', 'Таджикский'),
        ('en', 'English'),
        ('fa', 'Фарси'),
    ]

    user = models.OneToOneField(
        'auth.User',
        on_delete=models.CASCADE,
        related_name='profile',
    )
    display_name = models.CharField(max_length=40, blank=True)
    country_code = models.CharField(
        max_length=5,
        choices=COUNTRY_CHOICES,
        default='NONE',
    )
    learning_language = models.CharField(max_length=10, default='sgh')
    bio = models.CharField(max_length=160, blank=True)
    theme_idx = models.PositiveSmallIntegerField(default=0)
    public_profile = models.BooleanField(default=True)
    daily_goal = models.PositiveSmallIntegerField(
        choices=[(20, '20 XP'), (50, '50 XP'), (100, '100 XP')],
        default=50,
    )
    auto_play_audio = models.BooleanField(default=True)
    sound_effects = models.BooleanField(default=True)
    daily_reminder = models.BooleanField(default=False)
    theme = models.CharField(
        max_length=5,
        choices=[('light', 'Light'), ('dark', 'Dark')],
        default='light',
    )
    ui_language = models.CharField(
        max_length=2,
        choices=LANGUAGE_CHOICES,
        default='ru',
    )
    last_seen_at = models.DateTimeField(null=True, blank=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Profile for {self.user.username}'


class ProfileFollow(models.Model):
    follower = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='following_relations',
    )
    followed = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='follower_relations',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('follower', 'followed'),
                name='unique_profile_follow',
            ),
            models.CheckConstraint(
                condition=~Q(follower=F('followed')),
                name='profile_follow_users_differ',
            ),
        ]


class ChannelSubscription(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='channel_subscriptions',
    )
    channel_id = models.CharField(max_length=32, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_read_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('user', 'channel_id'),
                name='unique_channel_subscription',
            ),
        ]


class ProfileBlock(models.Model):
    blocker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile_blocks_made',
    )
    blocked = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile_blocks_received',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('blocker', 'blocked'),
                name='unique_profile_block',
            ),
            models.CheckConstraint(
                condition=~Q(blocker=F('blocked')),
                name='profile_block_users_differ',
            ),
        ]


class ProfileReport(models.Model):
    class Reason(models.TextChoices):
        SPAM = 'spam', 'Spam'
        HARASSMENT = 'harassment', 'Harassment or bullying'
        HATE_SPEECH = 'hate_speech', 'Hate speech'
        INAPPROPRIATE_CONTENT = 'inappropriate_content', 'Inappropriate content'
        IMPERSONATION = 'impersonation', 'Impersonation'
        OTHER = 'other', 'Other'

    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile_reports_made',
    )
    reported = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='profile_reports_received',
    )
    reason = models.CharField(max_length=32, choices=Reason.choices)
    details = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=('reporter', 'reported'),
                name='unique_profile_report_per_user',
            ),
            models.CheckConstraint(
                condition=~Q(reporter=F('reported')),
                name='profile_report_users_differ',
            ),
        ]


class ProfileNote(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='chat_note',
    )
    text = models.CharField(max_length=60)
    published_at = models.DateTimeField(auto_now=True)
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        ordering = ('-published_at',)

    def __str__(self):
        return f'Note by {self.user_id}'

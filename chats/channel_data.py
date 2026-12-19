from django.utils import timezone
from django.db.models import Prefetch

from chats.models import Channel, ChannelPost
from users.country_catalog import COUNTRY_OFFICIAL_LANGUAGES
from lessons.language_catalog import normalize_language_code
from users.models import ChannelSubscription

def should_show_language_tag(country_code, language):
    normalized_language = normalize_language_code(language)
    return normalized_language not in COUNTRY_OFFICIAL_LANGUAGES.get(
        country_code,
        (),
    )


def get_channel_data(user=None):
    channel_rows = Channel.objects.filter(
        is_active=True,
    ).prefetch_related(
        Prefetch(
            'posts',
            queryset=ChannelPost.objects.filter(
                is_published=True,
            ).order_by('published_at', 'pk'),
            to_attr='published_posts',
        ),
    )
    subscriptions = {}
    if user:
        subscriptions = {
            subscription.channel_id: subscription.last_read_at
            for subscription in ChannelSubscription.objects.filter(user=user)
        }
    channels = []
    for channel in channel_rows:
        channel_language = normalize_language_code(channel.language)
        description_fallback = (
            channel.description_ru
            or channel.description_tg
            or channel.description_en
            or channel.description_fa
        )
        descriptions = {
            language: (
                getattr(channel, f'description_{language}')
                or description_fallback
            )
            for language in ('ru', 'tg', 'en', 'fa')
        }
        posts = [
            {
                'side': 'post',
                'id': post.post_id,
                'sender': post.sender,
                'text': post.text,
                'time': timezone.localtime(post.published_at).strftime('%H:%M'),
                'views': post.views,
                'comments': len(post.demo_comments),
                'demo_comments': post.demo_comments,
            }
            for post in channel.published_posts
        ]
        last_read_at = subscriptions.get(channel.pk)
        unread_count = 0
        if (
            last_read_at is not None
            or channel.pk in subscriptions
        ) and channel.administrator_id != getattr(user, 'pk', None):
            unread_count = sum(
                last_read_at is None or post.published_at > last_read_at
                for post in channel.published_posts
            )
        subscriber_count = channel.subscriber_count
        channels.append({
            'id': channel.pk,
            'folder': 'channels',
            'name': channel.name,
            'handle': channel.handle,
            'initial': channel.initial or channel.handle[:3].upper(),
            'gradient': channel.gradient,
            'language': channel_language,
            'country_code': channel.country_code,
            'country_flag': (
                channel.country_code.lower()
                if len(channel.country_code) == 2
                else ''
            ),
            'show_language_tag': should_show_language_tag(
                channel.country_code,
                channel_language,
            ),
            'description': descriptions,
            'online': channel.online,
            'verified': channel.verified,
            'unread': unread_count,
            'time': posts[-1]['time'] if posts else '',
            'status': {
                'ru': f'{subscriber_count} подписчиков',
                'tg': f'{subscriber_count} обуначӣ',
                'en': f'{subscriber_count} subscribers',
                'fa': f'{subscriber_count} مشترک',
            },
            'messages': posts,
            'can_publish': bool(
                user
                and (
                    user.is_superuser
                    or channel.administrator_id == user.pk
                )
            ),
        })
    return channels

from datetime import timedelta

from django.db import migrations
from django.utils import timezone


def seed_demo_channels(apps, schema_editor):
    Channel = apps.get_model('chats', 'Channel')
    ChannelPost = apps.get_model('chats', 'ChannelPost')
    database = schema_editor.connection.alias
    now = timezone.now()
    channels = (
        {
            'id': 'ch_sgh',
            'name': 'Шугнанский (sgh)',
            'handle': 'sgh',
            'language': 'sgh',
            'initial': 'SGH',
            'description_ru': 'Официальный закреплённый канал шуғнанского курса Aria. Ежедневная лексика, аудиопроизношение и диалоги носителей с Памира.',
            'description_tg': 'Канали расмии курси шуғнонии Aria. Луғати ҳаррӯза, талаффузи аудиоӣ ва гуфтугӯҳои соҳибзабонони Помир.',
            'description_en': 'The official channel for Aria’s Shughni course. Daily vocabulary, audio pronunciation, and conversations with Pamiri speakers.',
            'description_fa': 'کانال رسمی دوره شغنانی آریا؛ واژگان روزانه، تلفظ صوتی و گفتگوهای گویشوران پامیری.',
            'gradient': 'linear-gradient(150deg, #35BDF8, #5865F2, #7E42F5)',
            'verified': True,
            'online': True,
            'unread': True,
            'subscriber_count': 412,
            'sort_order': 0,
            'posts': (
                {
                    'post_id': 'sgh-1',
                    'sender': 'Модератор sgh',
                    'text': '📌 Слово дня: «Чид» (čid) — дом, жилище.\nПример: «Маш чид Хоруғанд» — Наш дом в Хороге.',
                    'views': 318,
                    'published_at': now - timedelta(hours=2),
                    'demo_comments': [
                        {
                            'name': 'Рустам Алиев',
                            'username': 'rustam_wakhi',
                            'initial': 'Р',
                            'content': 'Спасибо за новое слово!',
                            'time': '13:50',
                            'gradient': 'linear-gradient(150deg, #10B981, #059669)',
                        },
                        {
                            'name': 'Нилуфар Карими',
                            'username': 'nilufar_fa',
                            'initial': 'Н',
                            'content': 'Очень полезный пример.',
                            'time': '14:02',
                            'gradient': 'linear-gradient(150deg, #F472B6, #A855F7)',
                        },
                    ],
                },
                {
                    'post_id': 'sgh-2',
                    'sender': 'Модератор sgh',
                    'text': '🎧 Полезные приветствия на каждый день:\n• «Салом алейкум» — Здравствуйте\n• «Ту ҳол чи рӯз?» — Как твои дела?',
                    'views': 389,
                    'published_at': now - timedelta(hours=1),
                    'demo_comments': [
                        {
                            'name': 'Рустам Алиев',
                            'username': 'rustam_wakhi',
                            'initial': 'Р',
                            'content': 'Очень похожие корни есть и в ваханском языке.',
                            'time': '10:30',
                            'gradient': 'linear-gradient(150deg, #10B981, #059669)',
                        },
                    ],
                },
            ),
        },
        {
            'id': 'ch_fas',
            'name': 'Персидский (fas)',
            'handle': 'fas',
            'language': 'fas',
            'initial': 'FAS',
            'description_ru': 'Канал курса персидского языка Aria. Полезные выражения, произношение и материалы для ежедневной практики.',
            'description_tg': 'Канали курси забони форсии Aria. Ибораҳои муфид, талаффуз ва мавод барои машқи ҳаррӯза.',
            'description_en': 'The Aria Persian course channel. Useful phrases, pronunciation, and materials for daily practice.',
            'description_fa': 'کانال دوره فارسی آریا؛ عبارت‌های کاربردی، تلفظ و مطالبی برای تمرین روزانه.',
            'gradient': 'linear-gradient(150deg, #F472B6, #A855F7)',
            'verified': True,
            'online': True,
            'unread': False,
            'subscriber_count': 385,
            'sort_order': 1,
            'posts': (
                {
                    'post_id': 'fas-1',
                    'sender': 'Нилуфар Карими',
                    'text': '🌸 Фраза дня на фарси:\n«زبان شیرین فارسی» — Сладкозвучный персидский язык.',
                    'views': 274,
                    'published_at': now - timedelta(minutes=30),
                    'demo_comments': [
                        {
                            'name': 'Фарид Саид',
                            'username': 'farid_s',
                            'initial': 'Ф',
                            'content': 'Красивое выражение!',
                            'time': '12:18',
                            'gradient': 'linear-gradient(150deg, #10B981, #059669)',
                        },
                    ],
                },
            ),
        },
    )

    for channel_data in channels:
        posts = channel_data.pop('posts')
        channel, _ = Channel.objects.using(database).update_or_create(
            pk=channel_data['id'],
            defaults=channel_data,
        )
        for post_data in posts:
            ChannelPost.objects.using(database).update_or_create(
                channel=channel,
                post_id=post_data['post_id'],
                defaults=post_data,
            )


def remove_demo_channels(apps, schema_editor):
    Channel = apps.get_model('chats', 'Channel')
    Channel.objects.using(schema_editor.connection.alias).filter(
        pk__in=('ch_sgh', 'ch_fas'),
    ).delete()


class Migration(migrations.Migration):

    dependencies = [
        ('chats', '0005_channel_channelpost'),
    ]

    operations = [
        migrations.RunPython(seed_demo_channels, remove_demo_channels),
    ]

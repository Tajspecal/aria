import uuid

from django.db.models import Q
from django.utils import timezone

from chats.models import (
    DirectConversation,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from .models import Profile, ProfileNote
from .profile_data import PROFILE_THEMES
from .presence import is_online

CHAT_FOLDERS = ('primary', 'channels', 'requests')

CHANNEL_DEMOS = (
    {
        'id': 'ch_sgh',
        'folder': 'channels',
        'name': 'Шугнанский (sgh)',
        'handle': 'sgh',
        'initial': 'SGH',
        'gradient': 'linear-gradient(150deg, #35BDF8, #5865F2, #7E42F5)',
        'online': True,
        'verified': True,
        'unread': 1,
        'time': '13:45',
        'status': {
            'ru': '412 подписчиков', 'tg': '412 обуначӣ',
            'en': '412 subscribers', 'fa': '۴۱۲ مشترک',
        },
        'messages': (
            {
                'side': 'post',
                'sender': 'Модератор sgh',
                'text': '📌 Слово дня: «Чид» (čid) — дом, жилище.\nПример: «Маш чид Хоруғанд» — Наш дом в Хороге.',
                'time': '13:45',
                'views': 318,
                'comments': 2,
            },
            {
                'side': 'post',
                'sender': 'Модератор sgh',
                'text': '🎧 Полезные приветствия на каждый день:\n• «Салом алейкум» — Здравствуйте\n• «Ту ҳол чи рӯз?» — Как твои дела?',
                'time': '10:15',
                'views': 389,
                'comments': 1,
            },
        ),
    },
    {
        'id': 'ch_fas',
        'folder': 'channels',
        'name': 'Персидский (fas)',
        'handle': 'fas',
        'initial': 'FAS',
        'gradient': 'linear-gradient(150deg, #F472B6, #A855F7)',
        'online': True,
        'verified': True,
        'unread': 0,
        'time': '12:10',
        'status': {
            'ru': '385 подписчиков', 'tg': '385 обуначӣ',
            'en': '385 subscribers', 'fa': '۳۸۵ مشترک',
        },
        'messages': (
            {
                'side': 'post',
                'sender': 'Нилуфар Карими',
                'text': '🌸 Фраза дня на фарси:\n«زبان شیرین فارسی» — Сладкозвучный персидский язык.',
                'time': '12:10',
                'views': 274,
                'comments': 1,
            },
        ),
    },
)

CHAT_GRADIENTS = (
    'linear-gradient(150deg, #35BDF8, #5865F2, #7E42F5)',
    'linear-gradient(150deg, #F472B6, #A855F7)',
    'linear-gradient(150deg, #F59E0B, #EF4444)',
    'linear-gradient(150deg, #10B981, #059669)',
)


def _user_name(user):
    profile = getattr(user, 'profile', None)
    return (profile.display_name if profile else '') or user.username


def _public_profile_user_id(user):
    profile = getattr(user, 'profile', None)
    return user.pk if profile and profile.public_profile else None


def _user_initial(user):
    return _user_name(user)[:1].upper()


def _chat_time(value):
    local_time = timezone.localtime(value)
    now = timezone.localtime()
    if local_time.date() == now.date():
        return local_time.strftime('%H:%M')
    return local_time.strftime('%Y-%m-%d')


def _direct_chat_data(user, conversation):
    other_user = (
        conversation.second_user
        if conversation.first_user_id == user.pk
        else conversation.first_user
    )
    latest = conversation.messages.select_related('sender').order_by(
        '-created_at',
        '-pk',
    ).first()
    member = conversation.members.filter(user=user).first()
    unread_count = 0
    if member and member.last_read_at:
        unread_count = conversation.messages.filter(
            created_at__gt=member.last_read_at,
        ).exclude(sender=user).count()
    elif member:
        unread_count = conversation.messages.exclude(sender=user).count()

    return {
        'id': str(conversation.pk),
        'conversation_id': str(conversation.pk),
        'folder': 'primary',
        'profile_user_id': _public_profile_user_id(other_user),
        'name': _user_name(other_user),
        'handle': other_user.username,
        'initial': _user_initial(other_user),
        'gradient': CHAT_GRADIENTS[other_user.pk % len(CHAT_GRADIENTS)],
        'online': False,
        'verified': False,
        'unread': unread_count,
        'time': _chat_time(latest.created_at) if latest else '',
        'status_text': _chat_time(latest.created_at) if latest else '',
        'last_message': latest.content if latest else '',
        '_updated_at': conversation.updated_at,
    }


def _group_chat_data(user, group):
    member = group.members.filter(user=user).first()
    latest = group.messages.order_by('-created_at', '-pk').first()
    unread_count = 0
    member_count = group.members.count()
    if member and member.last_read_at:
        unread_count = group.messages.filter(
            created_at__gt=member.last_read_at,
        ).exclude(sender=user).count()
    elif member:
        unread_count = group.messages.exclude(sender=user).count()

    return {
        'id': f'grp_{group.pk}',
        'group_id': str(group.pk),
        'folder': 'primary',
        'is_group': True,
        'name': group.name,
        'handle': group.name,
        'initial': group.name[:1].upper(),
        'gradient': PROFILE_THEMES[group.theme_index],
        'online': False,
        'verified': False,
        'unread': unread_count,
        'time': _chat_time(latest.created_at) if latest else '',
        'status_text': f'{member_count} members',
        'last_message': latest.content if latest else '',
        'member_count': member_count,
        'group_language': group.language,
        'description': group.description,
        '_updated_at': group.updated_at,
    }


def _request_chat_data(user, message_request):
    incoming = message_request.recipient_id == user.pk
    other_user = message_request.sender if incoming else message_request.recipient
    return {
        'id': f'req_{message_request.pk}',
        'request_id': message_request.pk,
        'folder': 'requests',
        'profile_user_id': _public_profile_user_id(other_user),
        'name': _user_name(other_user),
        'handle': other_user.username,
        'initial': _user_initial(other_user),
        'gradient': CHAT_GRADIENTS[other_user.pk % len(CHAT_GRADIENTS)],
        'online': False,
        'verified': False,
        'unread': int(incoming),
        'time': _chat_time(message_request.created_at),
        'status_text': 'Message request',
        'last_message': message_request.opening_message or '',
        'opening_message': message_request.opening_message,
        'incoming': incoming,
    }


def _search_people(user, query):
    search_term = query.casefold().lstrip('@').strip()
    if len(search_term) < 2:
        return []

    profiles = Profile.objects.filter(
        public_profile=True,
    ).exclude(
        user=user,
    ).filter(
        Q(display_name__icontains=search_term)
        | Q(user__username__icontains=search_term),
    ).select_related(
        'user',
    ).order_by(
        'display_name',
        'user__username',
    )

    return [
        {
            'id': profile.user_id,
            'username': profile.user.username,
            'name': profile.display_name or profile.user.username,
            'initial': (profile.display_name or profile.user.username)[:1].upper(),
            'gradient': CHAT_GRADIENTS[profile.user_id % len(CHAT_GRADIENTS)],
        }
        for profile in profiles
    ]


def get_chat_page_data(user, language, folder, search, chat_filter, chat_id):
    people = _search_people(user, search) if folder == 'primary' and search else []

    if folder == 'primary':
        conversations = DirectConversation.objects.filter(
            Q(first_user=user) | Q(second_user=user),
        ).select_related(
            'first_user',
            'second_user',
        )
        chats = [
            _direct_chat_data(user, conversation)
            for conversation in conversations
        ]
        groups = GroupConversation.objects.filter(
            members__user=user,
        ).prefetch_related(
            'members',
        )
        chats.extend(_group_chat_data(user, group) for group in groups)
        chats.sort(key=lambda chat: chat['_updated_at'], reverse=True)
    elif folder == 'requests':
        requests = MessageRequest.objects.filter(
            Q(sender=user) | Q(recipient=user),
            status=MessageRequest.Status.PENDING,
        ).select_related(
            'sender',
            'recipient',
        )
        chats = [_request_chat_data(user, item) for item in requests]
    else:
        chats = []
        for chat in CHANNEL_DEMOS:
            status = chat['status'].get(language, chat['status']['ru'])
            last_message = chat['messages'][-1]['text']
            chats.append({
                **chat,
                'status_text': status,
                'last_message': last_message,
            })

    if chat_filter == 'unread':
        chats = [chat for chat in chats if chat['unread']]
    elif chat_filter == 'online':
        chats = [chat for chat in chats if chat['online']]

    if search:
        search_term = search.casefold().lstrip('@')
        chats = [
            chat for chat in chats
            if search_term in ' '.join((
                chat['name'],
                chat['handle'],
                chat['last_message'],
            )).casefold()
        ]
    for chat in chats:
        chat.pop('_updated_at', None)

    selected_chat = None
    if chat_id.startswith('grp_'):
        try:
            group_id = uuid.UUID(chat_id[4:])
        except (ValueError, TypeError):
            group = None
        else:
            group = GroupConversation.objects.filter(
                pk=group_id,
                members__user=user,
            ).first()
        if group:
            selected_chat = _group_chat_data(user, group)
            member = group.members.filter(user=user).first()
            selected_chat['member_role'] = member.role if member else GroupMember.Role.MEMBER
            selected_chat['messages'] = [
                {
                    'side': (
                        'system' if item.is_system
                        else 'outgoing' if item.sender_id == user.pk
                        else 'incoming'
                    ),
                    'text': item.content,
                    'time': _chat_time(item.created_at),
                    'id': item.pk,
                    'sender_name': (
                        _user_name(item.sender) if item.sender else ''
                    ),
                    'sender_id': item.sender_id,
                    'is_system': item.is_system,
                }
                for item in group.messages.select_related(
                    'sender',
                    'sender__profile',
                ).order_by('-created_at', '-pk')[:100][::-1]
            ]
    elif chat_id.startswith('req_'):
        try:
            request_id = int(chat_id[4:])
        except ValueError:
            request_id = None
        if request_id:
            message_request = MessageRequest.objects.filter(
                Q(sender=user) | Q(recipient=user),
                pk=request_id,
                status=MessageRequest.Status.PENDING,
            ).select_related('sender', 'recipient').first()
            if message_request:
                selected_chat = _request_chat_data(user, message_request)
                selected_chat['messages'] = []
                if message_request.opening_message:
                    selected_chat['messages'].append({
                        'side': 'incoming' if selected_chat['incoming'] else 'outgoing',
                        'text': message_request.opening_message,
                        'time': _chat_time(message_request.created_at),
                    })
    else:
        try:
            conversation_id = uuid.UUID(chat_id)
            conversation = DirectConversation.objects.filter(
                Q(first_user=user) | Q(second_user=user),
                pk=conversation_id,
            ).select_related('first_user', 'second_user').first()
        except (ValueError, TypeError, AttributeError):
            conversation = None
        if conversation:
            selected_chat = _direct_chat_data(user, conversation)
            selected_chat['messages'] = [
                {
                    'side': 'outgoing' if item.sender_id == user.pk else 'incoming',
                    'text': item.content,
                    'time': _chat_time(item.created_at),
                    'id': item.pk,
                }
                for item in conversation.messages.order_by('-created_at', '-pk')[:100][::-1]
            ]

    if not selected_chat:
        selected_chat = next(
            (chat for chat in CHANNEL_DEMOS if chat['id'] == chat_id),
            None,
        )
        if selected_chat:
            selected_chat = {
                **selected_chat,
                'status_text': selected_chat['status'].get(
                    language,
                    selected_chat['status']['ru'],
                ),
            }

    incoming_request_count = MessageRequest.objects.filter(
        recipient=user,
        status=MessageRequest.Status.PENDING,
    ).count()
    now = timezone.now()
    my_note = ProfileNote.objects.filter(
        user=user,
        expires_at__gt=now,
    ).first()
    chat_notes = [
        {
            'profile_user_id': note.user_id,
            'folder': 'primary',
            'name': _user_name(note.user),
            'initial': _user_initial(note.user),
            'gradient': CHAT_GRADIENTS[note.user_id % len(CHAT_GRADIENTS)],
            'text': note.text,
            'online': is_online(note.user.profile.last_seen_at, now),
            'expires_at': note.expires_at.isoformat(),
        }
        for note in ProfileNote.objects.filter(
            expires_at__gt=now,
            user__profile__public_profile=True,
        ).exclude(
            user=user,
        ).filter(
            Q(user__direct_conversations_first__second_user=user)
            | Q(user__direct_conversations_second__first_user=user),
        ).select_related(
            'user',
            'user__profile',
        ).order_by(
            '-published_at',
        ).distinct()
    ]
    my_last_seen = Profile.objects.filter(
        user=user,
    ).values_list('last_seen_at', flat=True).first()

    return {
        'chats': chats,
        'selected_chat': selected_chat,
        'chat_notes': chat_notes,
        'my_note': my_note.text if my_note else '',
        'my_note_expires_at': (
            my_note.expires_at.isoformat() if my_note else ''
        ),
        'my_online': is_online(my_last_seen, now),
        'request_count': incoming_request_count,
        'chat_people': people,
    }

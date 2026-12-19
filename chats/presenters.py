from django.db.models import Q
from django.utils import timezone

from lessons.language_catalog import (
    LANGUAGE_COUNTRY_CODES,
    normalize_language_code,
)
from users.models import Profile
from users.profile_data import PROFILE_THEMES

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
    unread_count = getattr(conversation, 'unread_count', None)
    if unread_count is None:
        latest = conversation.messages.order_by('-created_at', '-pk').first()
        member = conversation.members.filter(user=user).first()
        unread_count = 0
        if member and member.last_read_at:
            unread_count = conversation.messages.filter(
                created_at__gt=member.last_read_at,
            ).exclude(sender=user).count()
        elif member:
            unread_count = conversation.messages.exclude(sender=user).count()
        latest_created_at = latest.created_at if latest else None
        latest_content = latest.content if latest else ''
    else:
        latest_created_at = getattr(
            conversation,
            'latest_created_at',
            None,
        )
        latest_content = getattr(conversation, 'latest_content', '') or ''

    return {
        'id': str(conversation.pk),
        'conversation_id': str(conversation.pk),
        'folder': 'primary',
        'other_user_id': other_user.pk,
        'profile_user_id': _public_profile_user_id(other_user),
        'name': _user_name(other_user),
        'handle': other_user.username,
        'initial': _user_initial(other_user),
        'gradient': CHAT_GRADIENTS[other_user.pk % len(CHAT_GRADIENTS)],
        'online': False,
        'verified': False,
        'unread': unread_count,
        'time': _chat_time(latest_created_at) if latest_created_at else '',
        'status_text': _chat_time(latest_created_at) if latest_created_at else '',
        'last_message': latest_content,
        '_updated_at': conversation.updated_at,
    }


def _group_chat_data(user, group):
    unread_count = getattr(group, 'unread_count', None)
    member_count = getattr(group, 'member_count', None)
    if unread_count is None or member_count is None:
        member = group.members.filter(user=user).first()
        latest = group.messages.order_by('-created_at', '-pk').first()
        unread_count = 0
        member_count = group.members.filter(deleted_at__isnull=True).count()
        if member and member.last_read_at:
            unread_count = group.messages.filter(
                created_at__gt=member.last_read_at,
            ).exclude(sender=user).count()
        elif member:
            unread_count = group.messages.exclude(sender=user).count()
        latest_created_at = latest.created_at if latest else None
        latest_content = latest.content if latest else ''
    else:
        latest_created_at = getattr(group, 'latest_created_at', None)
        latest_content = getattr(group, 'latest_content', '') or ''

    group_language = normalize_language_code(group.language)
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
        'time': _chat_time(latest_created_at) if latest_created_at else '',
        'status_text': f'{member_count} members',
        'last_message': latest_content,
        'member_count': member_count,
        'group_language': group_language,
        'group_country_code': LANGUAGE_COUNTRY_CODES.get(
            group_language,
            '',
        ),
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
        '_updated_at': message_request.updated_at,
        'profile_user_id': _public_profile_user_id(other_user),
        'name': _user_name(other_user),
        'handle': other_user.username,
        'initial': _user_initial(other_user),
        'gradient': CHAT_GRADIENTS[other_user.pk % len(CHAT_GRADIENTS)],
        'online': False,
        'verified': False,
        'unread': int(
            incoming and message_request.recipient_read_at is None
        ),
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

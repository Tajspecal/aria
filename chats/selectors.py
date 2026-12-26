"""Data selection and presentation for chat screens."""

from django.db.models import Count, F, OuterRef, Q, Subquery
from django.utils import timezone

from chats.models import (
    Channel,
    ChannelPost,
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupChatMessage,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from users.models import ChannelSubscription, Profile, ProfileBlock, ProfileNote
from users.presence import is_online

from .channel_data import get_channel_data
from .detail_selectors import get_selected_chat
from .presenters import (
    CHAT_GRADIENTS,
    _direct_chat_data,
    _group_chat_data,
    _request_chat_data,
    _user_initial,
    _user_name,
)

CHAT_FOLDERS = ('primary', 'channels')


def get_unread_counts(user):
    direct_memberships = ConversationMember.objects.filter(
        user=user,
        deleted_at__isnull=True,
    ).annotate(
        unread_count=Count(
            'conversation__messages',
            filter=(
                ~Q(conversation__messages__sender_id=user.pk)
                & (
                    Q(last_read_at__isnull=True)
                    | Q(conversation__messages__created_at__gt=F('last_read_at'))
                )
            ),
            distinct=True,
        ),
    )
    group_memberships = GroupMember.objects.filter(
        user=user,
        deleted_at__isnull=True,
    ).annotate(
        unread_count=Count(
            'group__messages',
            filter=(
                ~Q(group__messages__sender_id=user.pk)
                & (
                    Q(last_read_at__isnull=True)
                    | Q(group__messages__created_at__gt=F('last_read_at'))
                )
            ),
            distinct=True,
        ),
    )
    primary = sum(
        membership.unread_count for membership in direct_memberships
    ) + sum(
        membership.unread_count for membership in group_memberships
    )

    blocked_user_ids = set(
        ProfileBlock.objects.filter(
            Q(blocker=user) | Q(blocked=user),
        ).values_list('blocker_id', 'blocked_id'),
    )
    excluded_request_user_ids = set()
    for blocker_id, blocked_id in blocked_user_ids:
        excluded_request_user_ids.add(
            blocked_id if blocker_id == user.pk else blocker_id,
        )
    requests = MessageRequest.objects.filter(
        recipient=user,
        status=MessageRequest.Status.PENDING,
        hidden_for_recipient=False,
        recipient_read_at__isnull=True,
    )
    if excluded_request_user_ids:
        requests = requests.exclude(sender_id__in=excluded_request_user_ids)
    request_count = requests.count()
    primary += request_count

    subscriptions = list(
        ChannelSubscription.objects.filter(
            user=user,
            channel_id__in=Channel.objects.filter(is_active=True)
            .exclude(administrator=user)
            .values('pk'),
        ).values('channel_id', 'last_read_at')
    )
    unread_posts = Q()
    for subscription in subscriptions:
        channel_posts = Q(channel_id=subscription['channel_id'])
        if subscription['last_read_at'] is not None:
            channel_posts &= Q(
                published_at__gt=subscription['last_read_at'],
            )
        unread_posts |= channel_posts
    channels = (
        ChannelPost.objects.filter(
            unread_posts,
            is_published=True,
        ).count()
        if subscriptions
        else 0
    )

    return {
        'primary': primary,
        'channels': channels,
        'requests': 0,
        'total': primary + channels,
    }


def get_chat_page_data(user, language, folder, chat_filter, chat_id):
    blocked_user_ids = set(
        ProfileBlock.objects.filter(
            blocker=user,
        ).values_list('blocked_id', flat=True),
    )
    blocked_user_ids.update(
        ProfileBlock.objects.filter(
            blocked=user,
        ).values_list('blocker_id', flat=True),
    )
    channel_rows = (
        get_channel_data(user)
        if folder == 'channels' or chat_id.startswith('ch_')
        else []
    )

    if folder == 'primary':
        conversations = DirectConversation.objects.filter(
            Q(first_user=user) | Q(second_user=user),
            members__user=user,
            members__deleted_at__isnull=True,
        ).select_related(
            'first_user',
            'second_user',
            'first_user__profile',
            'second_user__profile',
        ).annotate(
            latest_content=Subquery(
                ChatMessage.objects.filter(
                    conversation=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('content')[:1]
            ),
            latest_created_at=Subquery(
                ChatMessage.objects.filter(
                    conversation=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('created_at')[:1]
            ),
            latest_sender_id=Subquery(
                ChatMessage.objects.filter(
                    conversation=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('sender_id')[:1]
            ),
            latest_delivered_at=Subquery(
                ChatMessage.objects.filter(
                    conversation=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('delivered_at')[:1]
            ),
            unread_count=Count(
                'messages',
                filter=(
                    ~Q(messages__sender_id=user.pk)
                    & (
                        Q(members__last_read_at__isnull=True)
                        | Q(
                            messages__created_at__gt=F(
                                'members__last_read_at',
                            ),
                        )
                    )
                ),
                distinct=True,
            ),
        ).distinct()
        unaccepted_request_conversation_ids = set(
            MessageRequest.objects.filter(
                conversation__isnull=False,
            ).filter(
                Q(sender=user) | Q(recipient=user),
            ).filter(
                status__in=(
                    MessageRequest.Status.PENDING,
                    MessageRequest.Status.DECLINED,
                ),
            ).values_list('conversation_id', flat=True)
        )
        chats = [
            _direct_chat_data(user, conversation)
            for conversation in conversations
            if conversation.pk not in unaccepted_request_conversation_ids
        ]
        groups = GroupConversation.objects.filter(
            members__user=user,
            members__deleted_at__isnull=True,
        ).annotate(
            latest_content=Subquery(
                GroupChatMessage.objects.filter(
                    group=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('content')[:1]
            ),
            latest_created_at=Subquery(
                GroupChatMessage.objects.filter(
                    group=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('created_at')[:1]
            ),
            latest_sender_id=Subquery(
                GroupChatMessage.objects.filter(
                    group=OuterRef('pk'),
                ).order_by('-created_at', '-pk').values('sender_id')[:1]
            ),
            unread_count=Count(
                'messages',
                filter=(
                    ~Q(messages__sender_id=user.pk)
                    & (
                        Q(members__last_read_at__isnull=True)
                        | Q(
                            messages__created_at__gt=F(
                                'members__last_read_at',
                            ),
                        )
                    )
                ),
                distinct=True,
            ),
            member_count=Subquery(
                GroupMember.objects.filter(
                    group=OuterRef('pk'),
                    deleted_at__isnull=True,
                ).order_by().values(
                    'group_id',
                ).annotate(
                    active_member_count=Count('pk'),
                ).values(
                    'active_member_count',
                )[:1],
            ),
        ).distinct()
        chats.extend(_group_chat_data(user, group) for group in groups)
        requests = MessageRequest.objects.filter(
            status=MessageRequest.Status.PENDING,
        ).filter(
            Q(recipient=user, hidden_for_recipient=False)
            | Q(sender=user, hidden_for_sender=False),
        ).exclude(
            sender_id__in=blocked_user_ids,
        ).exclude(
            recipient_id__in=blocked_user_ids,
        ).select_related(
            'sender',
            'sender__profile',
            'recipient',
            'recipient__profile',
        )
        chats.extend(_request_chat_data(user, item) for item in requests)
        chats.sort(key=lambda chat: chat['_updated_at'], reverse=True)
    else:
        chats = []
        subscribed_channel_ids = set(
            ChannelSubscription.objects.filter(
                user=user,
            ).values_list('channel_id', flat=True),
        )
        for chat in channel_rows:
            status = chat['status'].get(language, chat['status']['ru'])
            last_message = (
                chat['messages'][-1]['text'] if chat['messages'] else ''
            )
            chats.append({
                **chat,
                'status_text': status,
                'last_message': last_message,
                'is_subscribed': chat['id'] in subscribed_channel_ids,
            })

    if chat_filter == 'unread':
        chats = [chat for chat in chats if chat['unread']]
    elif chat_filter == 'online':
        chats = [chat for chat in chats if chat['online']]

    for chat in chats:
        chat.pop('_updated_at', None)

    selected_chat = get_selected_chat(
        user,
        chat_id,
        language,
        blocked_user_ids,
        channel_rows,
    )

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
        ).exclude(
            user_id__in=blocked_user_ids,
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
    }

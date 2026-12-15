import uuid

from django.db.models import Q

from chats.models import (
    DirectConversation,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from users.models import ChannelSubscription, ProfileBlock

from .presenters import (
    _chat_time,
    _direct_chat_data,
    _group_chat_data,
    _request_chat_data,
    _user_name,
)


def _group_detail(user, chat_id):
    try:
        group_id = uuid.UUID(chat_id[4:])
    except (ValueError, TypeError):
        return None
    group = GroupConversation.objects.filter(
        pk=group_id,
        members__user=user,
        members__deleted_at__isnull=True,
    ).first()
    if not group:
        return None

    selected_chat = _group_chat_data(user, group)
    member = group.members.filter(user=user).first()
    selected_chat['member_role'] = member.role if member else GroupMember.Role.MEMBER
    selected_chat['group_members'] = []
    for group_member in group.members.filter(
        deleted_at__isnull=True,
    ).select_related(
        'user',
        'user__profile',
    ).order_by(
        'joined_at',
        'pk',
    ):
        member_profile = getattr(group_member.user, 'profile', None)
        member_name = (
            member_profile.display_name
            if member_profile
            else ''
        ) or group_member.user.get_full_name() or group_member.user.username
        selected_chat['group_members'].append({
            'user_id': group_member.user_id,
            'name': member_name,
            'username': group_member.user.username,
            'initial': member_name[:1].upper(),
            'country_code': (
                member_profile.country_code if member_profile else 'NONE'
            ),
            'is_public': (
                member_profile.public_profile if member_profile else False
            ),
            'role': group_member.role,
        })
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
            'sender_name': _user_name(item.sender) if item.sender else '',
            'sender_id': item.sender_id,
            'is_system': item.is_system,
        }
        for item in group.messages.select_related(
            'sender',
            'sender__profile',
        ).order_by('-created_at', '-pk')[:100][::-1]
    ]
    return selected_chat


def _request_detail(user, chat_id, blocked_user_ids):
    try:
        request_id = int(chat_id[4:])
    except ValueError:
        return None
    if not request_id:
        return None

    message_request = MessageRequest.objects.filter(
        Q(sender=user) | Q(recipient=user),
        pk=request_id,
        status=MessageRequest.Status.PENDING,
    ).select_related('sender', 'recipient').first()
    if message_request and (
        (message_request.sender_id == user.pk and message_request.hidden_for_sender)
        or (
            message_request.recipient_id == user.pk
            and message_request.hidden_for_recipient
        )
    ):
        message_request = None
    if message_request and (
        message_request.sender_id in blocked_user_ids
        or message_request.recipient_id in blocked_user_ids
    ):
        message_request = None
    if not message_request:
        return None

    selected_chat = _request_chat_data(user, message_request)
    selected_chat['messages'] = []
    if message_request.opening_message:
        selected_chat['messages'].append({
            'side': 'incoming' if selected_chat['incoming'] else 'outgoing',
            'text': message_request.opening_message,
            'time': _chat_time(message_request.created_at),
        })
    return selected_chat


def _direct_detail(user, chat_id, blocked_user_ids):
    try:
        conversation_id = uuid.UUID(chat_id)
        conversation = DirectConversation.objects.filter(
            Q(first_user=user) | Q(second_user=user),
            pk=conversation_id,
            members__user=user,
            members__deleted_at__isnull=True,
        ).select_related('first_user', 'second_user').first()
    except (ValueError, TypeError, AttributeError):
        return None
    if not conversation:
        return None

    selected_chat = _direct_chat_data(user, conversation)
    other_user_id = (
        conversation.second_user_id
        if conversation.first_user_id == user.pk
        else conversation.first_user_id
    )
    selected_chat['is_blocked'] = other_user_id in blocked_user_ids
    selected_chat['blocked_by_me'] = ProfileBlock.objects.filter(
        blocker=user,
        blocked_id=other_user_id,
    ).exists()
    selected_chat['messages'] = [
        {
            'side': 'outgoing' if item.sender_id == user.pk else 'incoming',
            'text': item.content,
            'time': _chat_time(item.created_at),
            'id': item.pk,
        }
        for item in conversation.messages.order_by('-created_at', '-pk')[:100][::-1]
    ]
    return selected_chat


def _channel_detail(user, chat_id, language, channel_rows):
    selected_chat = next(
        (chat for chat in channel_rows if chat['id'] == chat_id),
        None,
    )
    if not selected_chat:
        return None
    return {
        **selected_chat,
        'is_subscribed': ChannelSubscription.objects.filter(
            user=user,
            channel_id=selected_chat['id'],
        ).exists(),
        'status_text': selected_chat['status'].get(
            language,
            selected_chat['status']['ru'],
        ),
    }


def get_selected_chat(user, chat_id, language, blocked_user_ids, channel_rows):
    if chat_id.startswith('grp_'):
        selected_chat = _group_detail(user, chat_id)
    elif chat_id.startswith('req_'):
        selected_chat = _request_detail(user, chat_id, blocked_user_ids)
    else:
        selected_chat = _direct_detail(user, chat_id, blocked_user_ids)

    if selected_chat:
        return selected_chat
    return _channel_detail(user, chat_id, language, channel_rows)

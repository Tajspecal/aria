import json
import uuid
from datetime import datetime, timedelta

from asgiref.sync import async_to_sync, sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth.models import User
from django.test import Client, TestCase, TransactionTestCase
from django.urls import reverse
from django.utils import timezone

from config.asgi import application
from users.models import Profile, ProfileNote

from .models import (
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupChatMessage,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from .routing import websocket_urlpatterns


class ChatApiTests(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(username='sender', password='simple')
        self.recipient = User.objects.create_user(
            username='recipient',
            password='simple',
        )
        self.outsider = User.objects.create_user(
            username='outsider',
            password='simple',
        )
        Profile.objects.update_or_create(
            user=self.sender,
            defaults={'display_name': 'Sender'},
        )
        Profile.objects.update_or_create(
            user=self.recipient,
            defaults={'display_name': 'Recipient'},
        )
        Profile.objects.update_or_create(
            user=self.outsider,
            defaults={'display_name': 'Outsider'},
        )
        self.client.force_login(self.sender)

    def post_json(self, url, payload):
        return self.client.post(
            url,
            data=json.dumps(payload),
            content_type='application/json',
        )

    def create_conversation(self):
        first_user, second_user = sorted(
            (self.sender, self.recipient),
            key=lambda user: user.pk,
        )
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=self.sender,
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=self.recipient,
        )
        return conversation

    def test_request_search_hides_private_users_and_rejects_self(self):
        Profile.objects.filter(user=self.recipient).update(public_profile=False)

        search = self.client.get(reverse('chats:search-users'), {'q': 'recip'})
        self.assertEqual(search.json()['results'], [])

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        self.assertEqual(response.status_code, 404)

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.sender.pk},
        )
        self.assertEqual(response.status_code, 400)

    def test_user_search_returns_every_matching_public_profile(self):
        for index in range(17):
            User.objects.create_user(username=f'match_user_{index}')

        response = self.client.get(
            reverse('chats:search-users'),
            {'q': 'match_user'},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()['results']), 17)

    def test_note_is_shown_until_24_hour_expiration(self):
        response = self.post_json(
            reverse('chats:publish-note'),
            {'text': 'Салом!'},
        )

        self.assertEqual(response.status_code, 201)
        expires_at = datetime.fromisoformat(response.json()['expires_at'])
        self.assertAlmostEqual(
            (expires_at - timezone.now()).total_seconds(),
            24 * 60 * 60,
            delta=5,
        )
        note = ProfileNote.objects.get(user=self.sender)
        self.assertEqual(note.text, 'Салом!')
        self.assertContains(
            self.client.get(reverse('app'), {'tab': 'chats'}),
            'Салом!',
        )

        ProfileNote.objects.filter(pk=note.pk).update(
            expires_at=timezone.now() - timedelta(seconds=1),
        )
        expired_response = self.client.get(
            reverse('app'),
            {'tab': 'chats'},
        )
        self.assertNotContains(expired_response, 'Салом!')
        self.assertContains(expired_response, 'class="note-bubble muted"')

    def test_note_text_is_required_and_limited_to_60_characters(self):
        url = reverse('chats:publish-note')

        self.assertEqual(self.post_json(url, {'text': '  '}).status_code, 400)
        self.assertEqual(
            self.post_json(url, {'text': 'x' * 61}).status_code,
            400,
        )
        self.assertFalse(ProfileNote.objects.exists())

    def test_message_request_is_persisted_and_duplicates_are_idempotent(self):
        response = self.post_json(
            reverse('chats:create-request'),
            {
                'recipient_id': self.recipient.pk,
                'opening_message': 'Hello!',
            },
        )
        self.assertEqual(response.status_code, 201)
        request_id = response.json()['request_id']
        self.assertEqual(
            MessageRequest.objects.get(pk=request_id).opening_message,
            'Hello!',
        )

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['request_id'], request_id)
        self.assertEqual(MessageRequest.objects.count(), 1)

    def test_incoming_request_can_be_accepted_and_starts_direct_chat(self):
        message_request = MessageRequest.objects.create(
            sender=self.recipient,
            recipient=self.sender,
            opening_message='Can we practice?',
        )

        response = self.post_json(
            reverse('chats:request-action', args=[message_request.pk]),
            {'action': 'accept'},
        )

        self.assertEqual(response.status_code, 200)
        conversation = DirectConversation.objects.get(
            pk=response.json()['conversation_id'],
        )
        self.assertEqual(conversation.members.count(), 2)
        message = ChatMessage.objects.get(conversation=conversation)
        self.assertEqual(message.sender, self.recipient)
        self.assertEqual(message.content, 'Can we practice?')
        message_request.refresh_from_db()
        self.assertEqual(message_request.status, MessageRequest.Status.ACCEPTED)

    def test_declined_request_cannot_be_accepted_later(self):
        message_request = MessageRequest.objects.create(
            sender=self.recipient,
            recipient=self.sender,
            opening_message='Hi',
        )
        url = reverse('chats:request-action', args=[message_request.pk])

        response = self.post_json(url, {'action': 'decline'})
        self.assertEqual(response.json()['status'], 'declined')
        response = self.post_json(url, {'action': 'accept'})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(DirectConversation.objects.exists())

    def test_messages_are_limited_to_participants_and_validated(self):
        conversation = self.create_conversation()
        url = reverse('chats:messages', args=[conversation.pk])

        response = self.post_json(url, {'content': '   '})
        self.assertEqual(response.status_code, 400)
        response = self.post_json(url, {'content': 'x' * 2001})
        self.assertEqual(response.status_code, 400)

        response = self.post_json(url, {'content': 'Persisted message'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['content'], 'Persisted message')

        self.client.force_login(self.outsider)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.json())
        response = self.post_json(
            reverse('chats:request-action', args=[1]),
            {'action': 'accept'},
        )
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.json())

        self.client.force_login(self.recipient)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [message['content'] for message in response.json()['messages']],
            ['Persisted message'],
        )

    def test_chat_api_returns_json_for_anonymous_requests(self):
        self.client.logout()

        response = self.client.get(reverse('chats:search-users'))

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()['error'], 'Войдите в аккаунт, чтобы пользоваться чатами.')

    def test_group_creation_validates_members_and_persists_owner(self):
        response = self.post_json(
            reverse('chats:create-group'),
            {
                'name': 'Language practice',
                'description': 'Practice together',
                'language': 'general',
                'theme_index': 1,
                'member_ids': [self.recipient.pk],
            },
        )

        self.assertEqual(response.status_code, 201)
        group = GroupConversation.objects.get(pk=response.json()['id'])
        self.assertEqual(group.name, 'Language practice')
        self.assertEqual(group.members.count(), 2)
        self.assertEqual(
            group.members.get(user=self.sender).role,
            GroupMember.Role.OWNER,
        )

    def test_group_creation_rejects_invalid_language_and_private_members(self):
        url = reverse('chats:create-group')
        payload = {
            'name': 'Language practice',
            'member_ids': [self.recipient.pk],
        }

        response = self.post_json(url, {**payload, 'language': []})
        self.assertEqual(response.status_code, 400)

        Profile.objects.filter(user=self.recipient).update(public_profile=False)
        response = self.post_json(url, payload)
        self.assertEqual(response.status_code, 404)
        self.assertFalse(GroupConversation.objects.exists())

    def test_group_messages_are_restricted_to_members(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Practice',
        )
        GroupMember.objects.create(
            group=group,
            user=self.sender,
            role=GroupMember.Role.OWNER,
        )
        GroupMember.objects.create(group=group, user=self.recipient)
        url = reverse('chats:group-messages', args=[group.pk])

        response = self.post_json(url, {'content': 'Hello group'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            GroupChatMessage.objects.get(group=group).content,
            'Hello group',
        )

        self.client.force_login(self.outsider)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 404)


class ChatWebSocketTests(TestCase):
    async def test_anonymous_user_cannot_connect(self):
        communicator = WebsocketCommunicator(
            application,
            f'/ws/chats/{uuid.uuid4()}/',
        )

        connected, _ = await communicator.connect()

        self.assertFalse(connected)


class AuthenticatedChatWebSocketTests(TransactionTestCase):
    def setUp(self):
        self.member = User.objects.create_user(username='socket_member')
        self.other_member = User.objects.create_user(username='socket_other')
        self.outsider = User.objects.create_user(username='socket_outsider')
        first_user, second_user = sorted(
            (self.member, self.other_member),
            key=lambda user: user.pk,
        )
        self.conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(
            conversation=self.conversation,
            user=self.member,
        )
        ConversationMember.objects.create(
            conversation=self.conversation,
            user=self.other_member,
        )
        self.message_client = Client()
        self.message_client.force_login(self.other_member)

    def _communicator(self, user):
        communicator = WebsocketCommunicator(
            URLRouter(websocket_urlpatterns),
            f'/ws/chats/{self.conversation.pk}/',
        )
        communicator.scope['user'] = user
        return communicator

    def test_only_conversation_members_connect_and_receive_events(self):
        async def verify_connections_and_delivery():
            member_socket = self._communicator(self.member)
            member_connected, member_detail = await member_socket.connect()
            outsider_socket = self._communicator(self.outsider)
            outsider_connected, _ = await outsider_socket.connect()

            if member_connected:
                response = await sync_to_async(
                    self.message_client.post,
                    thread_sensitive=True,
                )(
                    reverse(
                        'chats:messages',
                        args=[self.conversation.pk],
                    ),
                    data=json.dumps({'content': 'Realtime message'}),
                    content_type='application/json',
                )
                received = await member_socket.receive_json_from()
                await member_socket.disconnect()
            else:
                response = None
                received = None

            return (
                member_connected,
                member_detail,
                outsider_connected,
                response,
                received,
            )

        (
            member_connected,
            member_detail,
            outsider_connected,
            response,
            received,
        ) = async_to_sync(verify_connections_and_delivery)()

        self.assertTrue(member_connected, repr(member_detail))
        self.assertFalse(outsider_connected)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            received,
            {
                'id': ChatMessage.objects.get(conversation=self.conversation).pk,
                'content': 'Realtime message',
                'sender_id': self.other_member.pk,
                'sender_name': self.other_member.username,
                'created_at': ChatMessage.objects.get(
                    conversation=self.conversation,
                ).created_at.isoformat(),
            },
        )


import React, { useEffect, useMemo, useState } from 'react';
import {
  Hash,
  MessageCircle,
  Search,
  Send,
  Paperclip,
  Smile,
  MoreVertical,
  Users,
  Circle,
  ArrowLeft,
  Trash2,
  Wifi,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const STORAGE_KEY = 'nexusflow_chat_messages';

const TEAMMATES = [
  {
    id: 'alex',
    name: 'Alex Morgan',
    role: 'Backend Developer',
    online: true,
    color: 'bg-violet-500',
    initials: 'AM',
  },
  {
    id: 'sarah',
    name: 'Sarah Wilson',
    role: 'UI/UX Designer',
    online: true,
    color: 'bg-pink-500',
    initials: 'SW',
  },
  {
    id: 'james',
    name: 'James Carter',
    role: 'IoT Engineer',
    online: false,
    color: 'bg-amber-500',
    initials: 'JC',
  },
  {
    id: 'emily',
    name: 'Emily Davis',
    role: 'Frontend Developer',
    online: true,
    color: 'bg-emerald-500',
    initials: 'ED',
  },
];

const CONVERSATIONS = [
  {
    id: 'team',
    name: 'NexusFlow Team',
    type: 'group',
    description: 'General discussion for the NexusFlow team',
    members: 5,
    online: 3,
    unread: 2,
    lastMessage: 'Welcome to the team chat!',
    time: 'Now',
  },
  ...TEAMMATES.map((person) => ({
    id: person.id,
    name: person.name,
    type: 'direct',
    description: person.role,
    online: person.online,
    unread: person.id === 'alex' ? 1 : 0,
    lastMessage: 'Start a conversation',
    time: '',
    person,
  })),
];

const INITIAL_MESSAGES = {
  team: [
    {
      id: 1,
      senderId: 'alex',
      senderName: 'Alex Morgan',
      text: 'Hey everyone! Welcome to the NexusFlow team chat.',
      time: '10:30 AM',
    },
    {
      id: 2,
      senderId: 'sarah',
      senderName: 'Sarah Wilson',
      text: 'Great to have a shared space for project discussions!',
      time: '10:32 AM',
    },
    {
      id: 3,
      senderId: 'james',
      senderName: 'James Carter',
      text: 'We can use this channel to share updates and discuss new features.',
      time: '10:35 AM',
    },
    {
      id: 4,
      senderId: 'emily',
      senderName: 'Emily Davis',
      text: 'Sounds good! Looking forward to collaborating with everyone.',
      time: '10:38 AM',
    },
  ],
  alex: [
    {
      id: 5,
      senderId: 'alex',
      senderName: 'Alex Morgan',
      text: 'Hey! Let me know if you need any help with the backend integration.',
      time: '09:45 AM',
    },
  ],
  sarah: [],
  james: [],
  emily: [],
};

function getInitialMessages() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('Unable to load chat messages:', error);
  }

  return INITIAL_MESSAGES;
}

function Avatar({ person, size = 'md' }) {
  const dimensions = size === 'lg'
    ? 'w-11 h-11 text-sm'
    : 'w-10 h-10 text-xs';

  if (person.id === 'team') {
    return (
      <div className={`flex items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-500 ${dimensions}`}>
        <Users size={size === 'lg' ? 20 : 17} />
      </div>
    );
  }

  return (
    <div className={`${person.color} ${dimensions} rounded-xl flex items-center justify-center text-white font-bold shrink-0`}>
      {person.initials}
    </div>
  );
}

export default function Chat({ user }) {
  const { isDark } = useTheme();

  const [activeConversation, setActiveConversation] = useState('team');
  const [messages, setMessages] = useState(getInitialMessages);
  const [messageInput, setMessageInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadCounts, setUnreadCounts] = useState(
    Object.fromEntries(
      CONVERSATIONS.map((conversation) => [
        conversation.id,
        conversation.unread,
      ])
    )
  );
  const [showConversations, setShowConversations] = useState(true);

  const currentUser = user?.name || 'You';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (error) {
      console.error('Unable to save chat messages:', error);
    }
  }, [messages]);

  const selectedConversation = CONVERSATIONS.find(
    (conversation) => conversation.id === activeConversation
  );

  const currentMessages = messages[activeConversation] || [];

  const filteredConversations = useMemo(() => {
    return CONVERSATIONS.filter((conversation) =>
      conversation.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const formatTime = () =>
    new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleSelectConversation = (conversationId) => {
    setActiveConversation(conversationId);
    setUnreadCounts((previous) => ({
      ...previous,
      [conversationId]: 0,
    }));
    setShowConversations(false);
  };

  const handleSendMessage = (event) => {
    event.preventDefault();

    const trimmedMessage = messageInput.trim();

    if (!trimmedMessage) return;

    const newMessage = {
      id: Date.now(),
      senderId: 'me',
      senderName: currentUser,
      text: trimmedMessage,
      time: formatTime(),
    };

    setMessages((previous) => ({
      ...previous,
      [activeConversation]: [
        ...(previous[activeConversation] || []),
        newMessage,
      ],
    }));

    setMessageInput('');
  };

  const handleDeleteMessage = (messageId) => {
    setMessages((previous) => ({
      ...previous,
      [activeConversation]: (
        previous[activeConversation] || []
      ).filter((message) => message.id !== messageId),
    }));
  };

  const isDarkMode = isDark;

  const panel = isDarkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200';

  const textPrimary = isDarkMode
    ? 'text-slate-100'
    : 'text-slate-800';

  const textSecondary = isDarkMode
    ? 'text-slate-400'
    : 'text-slate-500';

  const inputStyle = isDarkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400';

  const hoverStyle = isDarkMode
    ? 'hover:bg-slate-800'
    : 'hover:bg-slate-100';

  return (
    <div className="h-full min-h-[600px] p-4 md:p-6 flex flex-col gap-5">

      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <MessageCircle size={20} className="text-cyan-500" />
            <h1 className={`text-2xl font-bold ${textPrimary}`}>
              Team Chat
            </h1>
          </div>

          <p className={`text-sm ${textSecondary}`}>
            Stay connected and collaborate with your team.
          </p>
        </div>

        <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${panel}`}>
          <Wifi size={15} className="text-emerald-500" />
          <span className={`text-xs font-medium ${textSecondary}`}>
            Prototype mode
          </span>
        </div>
      </div>

      {/* Chat workspace */}
      <div className={`flex-1 min-h-[480px] flex overflow-hidden rounded-2xl border shadow-sm ${panel}`}>

        {/* Conversation list */}
        <aside
          className={`
            w-full md:w-72 lg:w-80 shrink-0
            border-r ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}
            flex flex-col
            ${!showConversations ? 'hidden md:flex' : 'flex'}
          `}
        >
          <div className="p-4 border-b border-inherit">
            <h2 className={`font-semibold ${textPrimary}`}>
              Messages
            </h2>

            <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-xl border ${inputStyle}`}>
              <Search size={16} className={textSecondary} />

              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search conversations..."
                className="w-full bg-transparent outline-none text-sm"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            <p className={`px-3 pt-2 pb-3 text-[10px] font-bold tracking-widest uppercase ${textSecondary}`}>
              Conversations
            </p>

            {filteredConversations.map((conversation) => {
              const isActive = activeConversation === conversation.id;
              const person = conversation.person || conversation;

              return (
                <button
                  key={conversation.id}
                  onClick={() => handleSelectConversation(conversation.id)}
                  className={`
                    w-full flex items-center gap-3 p-3 mb-1 rounded-xl
                    text-left transition-all cursor-pointer
                    ${isActive
                      ? isDarkMode
                        ? 'bg-cyan-900/30 border border-cyan-700/50'
                        : 'bg-cyan-50 border border-cyan-200'
                      : `border border-transparent ${hoverStyle}`
                    }
                  `}
                >
                  <div className="relative shrink-0">
                    <Avatar person={person} />

                    {conversation.type === 'direct' && (
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 ${
                        isDarkMode ? 'border-slate-900' : 'border-white'
                      } ${conversation.online ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm font-semibold truncate ${textPrimary}`}>
                        {conversation.name}
                      </span>

                      {unreadCounts[conversation.id] > 0 && (
                        <span className="bg-cyan-500 text-white text-[10px] font-bold min-w-5 h-5 rounded-full flex items-center justify-center px-1">
                          {unreadCounts[conversation.id]}
                        </span>
                      )}
                    </div>

                    <p className={`text-xs truncate mt-1 ${textSecondary}`}>
                      {conversation.type === 'group'
                        ? `${conversation.members} members · ${conversation.online} online`
                        : conversation.online ? 'Online' : 'Offline'
                      }
                    </p>
                  </div>
                </button>
              );
            })}

            {filteredConversations.length === 0 && (
              <p className={`text-center text-xs py-8 ${textSecondary}`}>
                No conversations found.
              </p>
            )}
          </div>

          {/* Team status */}
          <div className={`p-4 border-t ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className={`text-xs ${textSecondary}`}>
                {TEAMMATES.filter((person) => person.online).length} teammates online
              </span>
            </div>
          </div>
        </aside>

        {/* Message panel */}
        <section className={`flex-1 min-w-0 flex flex-col ${
          showConversations ? 'hidden md:flex' : 'flex'
        }`}>

          {/* Conversation header */}
          <header className={`px-4 md:px-6 py-4 border-b flex items-center justify-between gap-3 ${
            isDarkMode ? 'border-slate-800' : 'border-slate-200'
          }`}>
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => setShowConversations(true)}
                className={`md:hidden p-2 rounded-lg ${hoverStyle} ${textSecondary}`}
                aria-label="Back to conversations"
              >
                <ArrowLeft size={18} />
              </button>

              <Avatar
                person={selectedConversation?.person || selectedConversation}
                size="lg"
              />

              <div className="min-w-0">
                <h2 className={`font-bold text-sm md:text-base truncate ${textPrimary}`}>
                  {selectedConversation?.name}
                </h2>

                <p className={`text-xs mt-1 ${textSecondary}`}>
                  {selectedConversation?.type === 'group'
                    ? `${selectedConversation.members} members · ${selectedConversation.online} online`
                    : selectedConversation?.online
                      ? 'Online'
                      : 'Offline'
                  }
                </p>
              </div>
            </div>

            <button
              className={`p-2 rounded-lg ${hoverStyle} ${textSecondary}`}
              title="More options"
              type="button"
            >
              <MoreVertical size={19} />
            </button>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
            <div className="text-center">
              <span className={`text-[10px] px-3 py-1 rounded-full ${
                isDarkMode
                  ? 'bg-slate-800 text-slate-400'
                  : 'bg-slate-100 text-slate-500'
              }`}>
                Today
              </span>
            </div>

            {currentMessages.map((message) => {
              const isMine = message.senderId === 'me';

              const sender = TEAMMATES.find(
                (person) => person.id === message.senderId
              );

              return (
                <div
                  key={message.id}
                  className={`flex gap-3 group ${
                    isMine ? 'flex-row-reverse' : ''
                  }`}
                >
                  {!isMine && (
                    <div className="shrink-0">
                      {sender ? (
                        <Avatar person={sender} />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-slate-500 text-white flex items-center justify-center text-xs font-bold">
                          {message.senderName?.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                  )}

                  <div className={`max-w-[80%] md:max-w-[70%] flex flex-col ${
                    isMine ? 'items-end' : 'items-start'
                  }`}>
                    {!isMine && (
                      <span className={`text-xs font-semibold mb-1 ${textSecondary}`}>
                        {message.senderName}
                      </span>
                    )}

                    <div className={`relative px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                      isMine
                        ? 'bg-cyan-600 text-white rounded-tr-sm'
                        : isDarkMode
                          ? 'bg-slate-800 text-slate-200 rounded-tl-sm'
                          : 'bg-slate-100 text-slate-700 rounded-tl-sm'
                    }`}>
                      <p className="whitespace-pre-wrap break-words">
                        {message.text}
                      </p>

                      {isMine && (
                        <button
                          onClick={() => handleDeleteMessage(message.id)}
                          title="Delete message"
                          className="absolute -top-3 -left-3 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg bg-rose-500 text-white shadow"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>

                    <span className={`text-[10px] mt-1 ${textSecondary}`}>
                      {message.time}
                    </span>
                  </div>
                </div>
              );
            })}

            {currentMessages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className={`p-4 rounded-2xl mb-3 ${
                  isDarkMode ? 'bg-slate-800' : 'bg-slate-100'
                }`}>
                  <MessageCircle size={28} className="text-cyan-500" />
                </div>

                <p className={`font-semibold text-sm ${textPrimary}`}>
                  Start a conversation
                </p>

                <p className={`text-xs mt-1 ${textSecondary}`}>
                  Send your first message to {selectedConversation?.name}.
                </p>
              </div>
            )}
          </div>

          {/* Message composer */}
          <form
            onSubmit={handleSendMessage}
            className={`p-3 md:p-4 border-t ${
              isDarkMode ? 'border-slate-800' : 'border-slate-200'
            }`}
          >
            <div className={`flex items-center gap-2 p-2 rounded-xl border ${inputStyle}`}>
              <button
                type="button"
                title="Attachment (coming soon)"
                className={`p-2 rounded-lg ${hoverStyle} ${textSecondary}`}
              >
                <Paperclip size={18} />
              </button>

              <input
                type="text"
                value={messageInput}
                onChange={(event) => setMessageInput(event.target.value)}
                placeholder={`Message ${selectedConversation?.name}...`}
                className="flex-1 min-w-0 bg-transparent outline-none text-sm"
              />

              <button
                type="button"
                onClick={() => setMessageInput((previous) => previous + ' 😊')}
                title="Add emoji"
                className={`p-2 rounded-lg ${hoverStyle} ${textSecondary}`}
              >
                <Smile size={18} />
              </button>

              <button
                type="submit"
                disabled={!messageInput.trim()}
                title="Send message"
                className="p-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors"
              >
                <Send size={17} />
              </button>
            </div>

            <p className={`text-[10px] mt-2 px-2 ${textSecondary}`}>
              Prototype chat · Messages are saved in this browser
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}

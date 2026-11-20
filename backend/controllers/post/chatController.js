// // controllers/post/postChatController.js
// import PostChat from '../../models/post/chatmodel.js';
// import Post from '../../models/post/post.js';

// const POPULATE_USER = 'firstName lastName username profilePicture';

// // GET or CREATE chat between post author and an applicant for a specific post
// export const getOrCreateChat = async (req, res) => {
//   try {
//     const { postId, participantId } = req.params;
//     const currentUserId = req.user._id;

//     const post = await Post.findById(postId);
//     if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

//     // Only post author or an applicant can access chat
//     const isAuthor = post.author.toString() === currentUserId.toString();
//     const isApplicant = post.applications?.some(
//       a => a.applicant.toString() === currentUserId.toString()
//     );
//     if (!isAuthor && !isApplicant) {
//       return res.status(403).json({ success: false, message: 'Access denied' });
//     }

//     const participants = [currentUserId.toString(), participantId].sort();

//     let chat = await PostChat.findOne({
//       post: postId,
//       participants: { $all: participants }
//     })
//       .populate('participants', POPULATE_USER)
//       .populate('post', 'title postType status')
//       .populate('messages.sender', POPULATE_USER);

//     if (!chat) {
//       chat = await PostChat.create({
//         post: postId,
//         participants,
//         messages: [],
//         unreadCount: { [currentUserId.toString()]: 0, [participantId]: 0 }
//       });
//       chat = await chat
//         .populate('participants', POPULATE_USER)
//         .then(c => c.populate('post', 'title postType status'))
//         .then(c => c.populate('messages.sender', POPULATE_USER));
//     }

//     // Mark messages as read for current user
//     let updated = false;
//     chat.messages.forEach(msg => {
//       if (msg.sender.toString() !== currentUserId.toString() && !msg.read) {
//         msg.read = true;
//         msg.readAt = new Date();
//         updated = true;
//       }
//     });
//     if (updated) {
//       chat.unreadCount.set(currentUserId.toString(), 0);
//       await chat.save();
//     }

//     res.status(200).json({ success: true, data: chat });
//   } catch (error) {
//     console.error('getOrCreateChat error:', error);
//     res.status(500).json({ success: false, message: 'Server error' });
//   }
// };

// // SEND a message
// export const sendMessage = async (req, res) => {
//   try {
//     const { postId, participantId } = req.params;
//     const { text } = req.body;
//     const currentUserId = req.user._id;

//     if (!text?.trim()) {
//       return res.status(400).json({ success: false, message: 'Message text is required' });
//     }

//     const participants = [currentUserId.toString(), participantId].sort();

//     let chat = await PostChat.findOne({
//       post: postId,
//       participants: { $all: participants }
//     });

//     if (!chat) {
//       chat = new PostChat({
//         post: postId,
//         participants,
//         messages: [],
//         unreadCount: {}
//       });
//     }

//     const message = {
//       sender: currentUserId,
//       text: text.trim(),
//       read: false,
//     };

//     chat.messages.push(message);
//     chat.lastMessage = text.trim().slice(0, 80);
//     chat.lastMessageAt = new Date();

//     // Increment unread for the other participant
//     const otherUserId = participantId;
//     const currentUnread = chat.unreadCount.get(otherUserId) || 0;
//     chat.unreadCount.set(otherUserId, currentUnread + 1);

//     await chat.save();
//     await chat.populate('messages.sender', POPULATE_USER);

//     const newMsg = chat.messages[chat.messages.length - 1];
//     res.status(201).json({ success: true, data: newMsg });
//   } catch (error) {
//     console.error('sendMessage error:', error);
//     res.status(500).json({ success: false, message: 'Server error' });
//   }
// };

// // GET all chats for a post (post author view — see all applicant chats)
// export const getPostChats = async (req, res) => {
//   try {
//     const { postId } = req.params;
//     const currentUserId = req.user._id;

//     const post = await Post.findById(postId);
//     if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
//     if (post.author.toString() !== currentUserId.toString()) {
//       return res.status(403).json({ success: false, message: 'Only post author can view all chats' });
//     }

//     const chats = await PostChat.find({ post: postId })
//       .populate('participants', POPULATE_USER)
//       .populate('post', 'title postType')
//       .sort({ lastMessageAt: -1 })
//       .lean();

//     const enriched = chats.map(chat => ({
//       ...chat,
//       unreadForMe: chat.unreadCount?.[currentUserId.toString()] || 0,
//       otherParticipant: chat.participants.find(p => p._id.toString() !== currentUserId.toString())
//     }));

//     res.status(200).json({ success: true, data: enriched });
//   } catch (error) {
//     res.status(500).json({ success: false, message: 'Server error' });
//   }
// };

// // GET all chats the current user is part of (applicant view — across all posts they applied to)
// export const getMyChats = async (req, res) => {
//   try {
//     const currentUserId = req.user._id.toString();

//     const chats = await PostChat.find({ participants: currentUserId })
//       .populate('participants', POPULATE_USER)
//       .populate('post', 'title postType status author')
//       .sort({ lastMessageAt: -1 })
//       .lean();

//     const enriched = chats.map(chat => ({
//       ...chat,
//       unreadForMe: chat.unreadCount?.[currentUserId] || 0,
//       otherParticipant: chat.participants.find(p => p._id.toString() !== currentUserId)
//     }));

//     res.status(200).json({ success: true, data: enriched });
//   } catch (error) {
//     res.status(500).json({ success: false, message: 'Server error' });
//   }
// };








import mongoose from 'mongoose';
import PostChat from '../../models/post/chatmodel.js';
import Post from '../../models/post/post.js';
import User from '../../models/user.js';

import { notifyUser, isUserOnline, CHAT_EVENTS } from '../../rental/utils/socket.js';
const POPULATE_USER = 'firstName lastName username profilePicture';
const MAX_MESSAGE_LENGTH = 2000;
const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;

/**
 * @swagger
 * components:
 *   parameters:
 *     PostId:
 *       in: path
 *       name: postId
 *       required: true
 *       schema:
 *         type: string
 *       description: ID of the post the chat belongs to
 *     ParticipantId:
 *       in: path
 *       name: participantId
 *       required: true
 *       schema:
 *         type: string
 *       description: ID of the other person in the chat (the post author, or an applicant)
 *     MessageId:
 *       in: path
 *       name: messageId
 *       required: true
 *       schema:
 *         type: string
 *   schemas:
 *     ChatUser:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         username:
 *           type: string
 *         profilePicture:
 *           type: string
 *     ChatMessage:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         sender:
 *           $ref: '#/components/schemas/ChatUser'
 *         text:
 *           type: string
 *           description: Empty string when the message was deleted
 *         read:
 *           type: boolean
 *         readAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *         deliveredAt:
 *           type: string
 *           format: date-time
 *           nullable: true
 *           description: Set if the recipient was online when the message was sent
 *         isDeleted:
 *           type: boolean
 *         createdAt:
 *           type: string
 *           format: date-time
 *     PostChat:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         post:
 *           type: object
 *           properties:
 *             _id:
 *               type: string
 *             title:
 *               type: string
 *             postType:
 *               type: string
 *             status:
 *               type: string
 *         participants:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/ChatUser'
 *         lastMessage:
 *           type: string
 *         lastMessageAt:
 *           type: string
 *           format: date-time
 *         unreadForMe:
 *           type: integer
 *           description: Unread messages in this chat for the logged-in user
 *         otherParticipant:
 *           $ref: '#/components/schemas/ChatUser'
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

// ==================== HELPERS ====================

const toId = (id) => new mongoose.Types.ObjectId(String(id));

const sendError = (res, { status, message }) =>
  res.status(status).json({ success: false, message });

/**
 * Chats are only allowed between the post author and one of its applicants.
 * Validates the post, the participant and the current user in one place.
 */
const resolveChatAccess = async (postId, currentUserId, participantId) => {
  if (!mongoose.isValidObjectId(postId) || !mongoose.isValidObjectId(participantId)) {
    return { error: { status: 400, message: 'Invalid post or participant id' } };
  }

  const me = String(currentUserId);
  if (participantId === me) {
    return { error: { status: 400, message: 'You cannot chat with yourself' } };
  }

  const post = await Post.findById(postId).select('author applications.applicant');
  if (!post) return { error: { status: 404, message: 'Post not found' } };

  const authorId = String(post.author);
  const applicantIds = (post.applications || []).map((a) => String(a.applicant));

  const authorToApplicant = me === authorId && applicantIds.includes(participantId);
  const applicantToAuthor = participantId === authorId && applicantIds.includes(me);

  if (!authorToApplicant && !applicantToAuthor) {
    return { error: { status: 403, message: 'Access denied' } };
  }

  return { post, me, participants: [me, participantId].sort() };
};

const findChat = (postId, participants) =>
  PostChat.findOne({ post: postId, participants: { $all: participants, $size: 2 } });

// Sum of this user's unread counts across all their chats (for the badge)
const getTotalUnread = async (userId) => {
  const [row] = await PostChat.aggregate([
    { $match: { participants: toId(userId) } },
    { $group: { _id: null, total: { $sum: `$unreadCount.${userId}` } } },
  ]);
  return row?.total || 0;
};

// Marks every incoming unread message as read in one atomic update and notifies via socket
const markChatRead = async ({ chatId, postId, readerId, otherId }) => {
  const now = new Date();

  const result = await PostChat.updateOne(
    { _id: chatId },
    {
      $set: {
        [`unreadCount.${readerId}`]: 0,
        'messages.$[m].read': true,
        'messages.$[m].readAt': now,
      },
    },
    { arrayFilters: [{ 'm.sender': { $ne: toId(readerId) }, 'm.read': false }] }
  );

  const changed = result.modifiedCount > 0;
  const totalUnread = await getTotalUnread(readerId);

  if (changed) {
    // Read receipt for the person who sent those messages
    notifyUser(otherId, CHAT_EVENTS.MESSAGES_READ, {
      postId,
      chatId: String(chatId),
      readerId,
      readAt: now,
    });
    // Keep the reader's other tabs/devices in sync
    notifyUser(readerId, CHAT_EVENTS.UNREAD_UPDATE, {
      postId,
      chatId: String(chatId),
      unreadForChat: 0,
      totalUnread,
    });
  }

  return { changed, totalUnread };
};

// Returns the newest `limit` messages (older than `before`, if given), oldest first
const fetchMessagesPage = async (chatId, before, limit) => {
  const cond = before ? { $lt: ['$$m.createdAt', before] } : true;

  const [row] = await PostChat.aggregate([
    { $match: { _id: toId(chatId) } },
    {
      $project: {
        messages: {
          $slice: [
            { $filter: { input: '$messages', as: 'm', cond } },
            -(limit + 1), // one extra to detect whether older messages exist
          ],
        },
      },
    },
  ]);

  let messages = row?.messages || [];
  const hasMore = messages.length > limit;
  if (hasMore) messages = messages.slice(1);

  await User.populate(messages, { path: 'sender', select: POPULATE_USER, model: User });

  return { messages, hasMore };
};

const parseLimit = (value) =>
  Math.min(Math.max(parseInt(value, 10) || DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);

// ==================== GET OR CREATE CHAT ====================

/**
 * @swagger
 * /api/posts/{postId}/chat/{participantId}:
 *   get:
 *     summary: Get (or create) the chat between the logged-in user and another participant on a post
 *     description: >
 *       Only the post author and its applicants can chat, and only with each other.
 *       Opening the chat marks all incoming messages as read, which triggers a
 *       `chat:messages_read` socket event to the other person and zeroes this
 *       chat's unread count. Returns the latest messages; use the `before` cursor on
 *       the messages endpoint to load older ones.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *       - $ref: '#/components/parameters/ParticipantId'
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 30
 *           maximum: 100
 *         description: Number of latest messages to return
 *     responses:
 *       200:
 *         description: Chat with its latest messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   allOf:
 *                     - $ref: '#/components/schemas/PostChat'
 *                     - type: object
 *                       properties:
 *                         messages:
 *                           type: array
 *                           items:
 *                             $ref: '#/components/schemas/ChatMessage'
 *                         hasMore:
 *                           type: boolean
 *                           description: True if older messages can be loaded
 *       400:
 *         description: Invalid id, or trying to chat with yourself
 *       401:
 *         description: Missing or invalid bearer token
 *       403:
 *         description: Not allowed to chat on this post
 *       404:
 *         description: Post not found
 *       500:
 *         description: Server error
 */
export const getOrCreateChat = async (req, res) => {
  try {
    const { postId, participantId } = req.params;
    const limit = parseLimit(req.query.limit);

    const access = await resolveChatAccess(postId, req.user._id, participantId);
    if (access.error) return sendError(res, access.error);
    const { me, participants } = access;

    let chat = await findChat(postId, participants).select('_id');
    if (!chat) {
      chat = await PostChat.create({ post: postId, participants });
    }

    // Opening the chat = reading it
    await markChatRead({ chatId: chat._id, postId, readerId: me, otherId: participantId });

    const [meta, page] = await Promise.all([
      PostChat.findById(chat._id)
        .select('-messages')
        .populate('participants', POPULATE_USER)
        .populate('post', 'title postType status')
        .lean(),
      fetchMessagesPage(chat._id, null, limit),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...meta,
        unreadForMe: meta.unreadCount?.[me] || 0,
        otherParticipant: meta.participants.find((p) => String(p._id) !== me),
        messages: page.messages,
        hasMore: page.hasMore,
      },
    });
  } catch (error) {
    console.error('getOrCreateChat error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== LOAD OLDER MESSAGES ====================

/**
 * @swagger
 * /api/posts/{postId}/chat/{participantId}/messages:
 *   get:
 *     summary: Load a page of messages (for infinite scroll)
 *     description: >
 *       Returns up to `limit` messages older than the `before` timestamp, oldest first.
 *       Does not mark anything as read. Pass the `createdAt` of the oldest message you
 *       currently have as `before`.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *       - $ref: '#/components/parameters/ParticipantId'
 *       - in: query
 *         name: before
 *         schema:
 *           type: string
 *           format: date-time
 *         description: Only return messages created before this time
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 30
 *           maximum: 100
 *     responses:
 *       200:
 *         description: A page of messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     messages:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/ChatMessage'
 *                     hasMore:
 *                       type: boolean
 *       400:
 *         description: Invalid id or invalid `before` date
 *       403:
 *         description: Not allowed to chat on this post
 *       404:
 *         description: Post or chat not found
 *       500:
 *         description: Server error
 */
export const getMessages = async (req, res) => {
  try {
    const { postId, participantId } = req.params;
    const limit = parseLimit(req.query.limit);

    let before = null;
    if (req.query.before) {
      before = new Date(req.query.before);
      if (isNaN(before.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid `before` date' });
      }
    }

    const access = await resolveChatAccess(postId, req.user._id, participantId);
    if (access.error) return sendError(res, access.error);

    const chat = await findChat(postId, access.participants).select('_id');
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });

    const page = await fetchMessagesPage(chat._id, before, limit);
    res.status(200).json({ success: true, data: page });
  } catch (error) {
    console.error('getMessages error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== SEND MESSAGE ====================

/**
 * @swagger
 * /api/posts/{postId}/chat/{participantId}/send:
 *   post:
 *     summary: Send a message
 *     description: >
 *       Saves the message, increments the recipient's unread count, and emits
 *       `chat:new_message` to the recipient's socket room with the message plus
 *       `unreadForChat` and `totalUnread`. If the recipient is online, the message is
 *       stored with `deliveredAt` set. Include a `clientId` to match an optimistic
 *       message in the UI; it is echoed back in the response.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *       - $ref: '#/components/parameters/ParticipantId'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [text]
 *             properties:
 *               text:
 *                 type: string
 *                 maxLength: 2000
 *               clientId:
 *                 type: string
 *                 description: Temporary id generated by the client for optimistic UI
 *           example:
 *             text: "Hi, is the position still open?"
 *             clientId: "tmp-1731950000000"
 *     responses:
 *       201:
 *         description: Message sent
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   allOf:
 *                     - $ref: '#/components/schemas/ChatMessage'
 *                     - type: object
 *                       properties:
 *                         clientId:
 *                           type: string
 *       400:
 *         description: Empty text, text too long, invalid id, or messaging yourself
 *       401:
 *         description: Missing or invalid bearer token
 *       403:
 *         description: Not allowed to chat on this post
 *       404:
 *         description: Post not found
 *       500:
 *         description: Server error
 */
export const sendMessage = async (req, res) => {
  try {
    const { postId, participantId } = req.params;
    const { clientId } = req.body;
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';

    if (!text) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }
    if (text.length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`,
      });
    }

    const access = await resolveChatAccess(postId, req.user._id, participantId);
    if (access.error) return sendError(res, access.error);
    const { me, participants } = access;

    let chat = await findChat(postId, participants).select('_id');
    if (!chat) {
      chat = await PostChat.create({ post: postId, participants });
    }

    const now = new Date();
    const messageId = new mongoose.Types.ObjectId();
    const delivered = isUserOnline(participantId);

    // One atomic update: push message, bump preview, bump recipient's unread count
    const updated = await PostChat.findOneAndUpdate(
      { _id: chat._id },
      {
        $push: {
          messages: {
            _id: messageId,
            sender: me,
            text,
            read: false,
            ...(delivered && { deliveredAt: now }),
            createdAt: now,
            updatedAt: now,
          },
        },
        $set: { lastMessage: text.slice(0, 80), lastMessageAt: now },
        $inc: { [`unreadCount.${participantId}`]: 1 },
      },
      { new: true, projection: { unreadCount: 1 } }
    );

    const sender = await User.findById(me).select(POPULATE_USER).lean();

    const message = {
      _id: String(messageId),
      sender,
      text,
      read: false,
      readAt: null,
      deliveredAt: delivered ? now : null,
      isDeleted: false,
      createdAt: now,
      updatedAt: now,
    };

    const unreadForChat = updated.unreadCount.get(participantId) || 1;
    const totalUnread = await getTotalUnread(participantId);

    notifyUser(participantId, CHAT_EVENTS.NEW_MESSAGE, {
      postId,
      chatId: String(chat._id),
      message,
      unreadForChat,
      totalUnread,
    });

    res.status(201).json({ success: true, data: { ...message, clientId } });
  } catch (error) {
    console.error('sendMessage error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== MARK AS READ ====================

/**
 * @swagger
 * /api/posts/{postId}/chat/{participantId}/read:
 *   patch:
 *     summary: Mark all incoming messages in a chat as read
 *     description: >
 *       Call this while the chat screen is open and a `chat:new_message` arrives.
 *       Sets the chat's unread count to 0 and emits `chat:messages_read` to the sender
 *       (read receipt) and `chat:unread_update` to the reader's other devices.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *       - $ref: '#/components/parameters/ParticipantId'
 *     responses:
 *       200:
 *         description: Messages marked as read
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     unreadForChat:
 *                       type: integer
 *                       example: 0
 *                     totalUnread:
 *                       type: integer
 *                       description: Unread messages across all of the user's chats
 *       400:
 *         description: Invalid id
 *       403:
 *         description: Not allowed to chat on this post
 *       404:
 *         description: Post or chat not found
 *       500:
 *         description: Server error
 */
export const markAsRead = async (req, res) => {
  try {
    const { postId, participantId } = req.params;

    const access = await resolveChatAccess(postId, req.user._id, participantId);
    if (access.error) return sendError(res, access.error);

    const chat = await findChat(postId, access.participants).select('_id');
    if (!chat) return res.status(404).json({ success: false, message: 'Chat not found' });

    const { totalUnread } = await markChatRead({
      chatId: chat._id,
      postId,
      readerId: access.me,
      otherId: participantId,
    });

    res.status(200).json({ success: true, data: { unreadForChat: 0, totalUnread } });
  } catch (error) {
    console.error('markAsRead error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== DELETE MESSAGE ====================

/**
 * @swagger
 * /api/posts/{postId}/chat/{participantId}/messages/{messageId}:
 *   delete:
 *     summary: Delete one of your own messages
 *     description: >
 *       Soft delete: the message stays in the thread with `isDeleted: true` and empty
 *       text. If the recipient had not read it yet, their unread count goes down.
 *       Emits `chat:message_deleted` to the other participant.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *       - $ref: '#/components/parameters/ParticipantId'
 *       - $ref: '#/components/parameters/MessageId'
 *     responses:
 *       200:
 *         description: Message deleted
 *       400:
 *         description: Invalid id
 *       403:
 *         description: Not allowed to chat on this post
 *       404:
 *         description: Message not found, already deleted, or not yours
 *       500:
 *         description: Server error
 */
export const deleteMessage = async (req, res) => {
  try {
    const { postId, participantId, messageId } = req.params;

    if (!mongoose.isValidObjectId(messageId)) {
      return res.status(400).json({ success: false, message: 'Invalid message id' });
    }

    const access = await resolveChatAccess(postId, req.user._id, participantId);
    if (access.error) return sendError(res, access.error);

    const chat = await PostChat.findOne({
      post: postId,
      participants: { $all: access.participants, $size: 2 },
      messages: {
        $elemMatch: { _id: messageId, sender: access.me, isDeleted: { $ne: true } },
      },
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Message not found, already deleted, or not yours',
      });
    }

    const msg = chat.messages.id(messageId);
    const wasUnread = !msg.read;
    const isLast = String(chat.messages[chat.messages.length - 1]._id) === String(messageId);

    const update = { $set: { 'messages.$.isDeleted': true, 'messages.$.text': '' } };
    if (isLast) update.$set.lastMessage = 'This message was deleted';
    if (wasUnread) update.$inc = { [`unreadCount.${participantId}`]: -1 };

    await PostChat.updateOne({ _id: chat._id, 'messages._id': toId(messageId) }, update);

    notifyUser(participantId, CHAT_EVENTS.MESSAGE_DELETED, {
      postId,
      chatId: String(chat._id),
      messageId,
    });

    if (wasUnread) {
      const fresh = await PostChat.findById(chat._id).select('unreadCount');
      notifyUser(participantId, CHAT_EVENTS.UNREAD_UPDATE, {
        postId,
        chatId: String(chat._id),
        unreadForChat: Math.max(0, fresh.unreadCount.get(participantId) || 0),
        totalUnread: await getTotalUnread(participantId),
      });
    }

    res.status(200).json({ success: true, message: 'Message deleted' });
  } catch (error) {
    console.error('deleteMessage error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== LIST CHATS ====================

/**
 * @swagger
 * /api/posts/{postId}/chats:
 *   get:
 *     summary: Get all chats on a post (post author only)
 *     description: Chats sorted by most recent message. Messages are not included; use the chat endpoint to open one.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - $ref: '#/components/parameters/PostId'
 *     responses:
 *       200:
 *         description: List of chats on the post
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PostChat'
 *       400:
 *         description: Invalid post id
 *       401:
 *         description: Missing or invalid bearer token
 *       403:
 *         description: Only the post author can view all chats
 *       404:
 *         description: Post not found
 *       500:
 *         description: Server error
 */
export const getPostChats = async (req, res) => {
  try {
    const { postId } = req.params;
    const me = String(req.user._id);

    if (!mongoose.isValidObjectId(postId)) {
      return res.status(400).json({ success: false, message: 'Invalid post id' });
    }

    const post = await Post.findById(postId).select('author');
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });
    if (String(post.author) !== me) {
      return res.status(403).json({ success: false, message: 'Only post author can view all chats' });
    }

    const chats = await PostChat.find({ post: postId })
      .select('-messages')
      .populate('participants', POPULATE_USER)
      .populate('post', 'title postType')
      .sort({ lastMessageAt: -1 })
      .lean();

    const enriched = chats.map((chat) => ({
      ...chat,
      unreadForMe: chat.unreadCount?.[me] || 0,
      otherParticipant: chat.participants.find((p) => String(p._id) !== me),
    }));

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    console.error('getPostChats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

/**
 * @swagger
 * /api/posts/my-chats:
 *   get:
 *     summary: Get every chat the logged-in user is part of, across all posts
 *     description: Sorted by most recent message, each with `unreadForMe`. Messages are not included.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of the user's chats
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PostChat'
 *       401:
 *         description: Missing or invalid bearer token
 *       500:
 *         description: Server error
 */
export const getMyChats = async (req, res) => {
  try {
    const me = String(req.user._id);

    const chats = await PostChat.find({ participants: me })
      .select('-messages')
      .populate('participants', POPULATE_USER)
      .populate('post', 'title postType status author')
      .sort({ lastMessageAt: -1 })
      .lean();

    const enriched = chats.map((chat) => ({
      ...chat,
      unreadForMe: chat.unreadCount?.[me] || 0,
      otherParticipant: chat.participants.find((p) => String(p._id) !== me),
    }));

    res.status(200).json({ success: true, data: enriched });
  } catch (error) {
    console.error('getMyChats error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ==================== TOTAL UNREAD (BADGE) ====================

/**
 * @swagger
 * /api/posts/my-chats/unread-count:
 *   get:
 *     summary: Get the total unread message count across all chats
 *     description: Use for the badge on the messages tab. Live updates arrive through `chat:new_message` and `chat:unread_update` socket events.
 *     tags: [Post Chat]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Total unread messages
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalUnread:
 *                       type: integer
 *                       example: 4
 *       401:
 *         description: Missing or invalid bearer token
 *       500:
 *         description: Server error
 */
export const getUnreadCount = async (req, res) => {
  try {
    const totalUnread = await getTotalUnread(String(req.user._id));
    res.status(200).json({ success: true, data: { totalUnread } });
  } catch (error) {
    console.error('getUnreadCount error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
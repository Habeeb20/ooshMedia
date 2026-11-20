// // routes/postChatRoutes.js
// import express from 'express';
// import { verifyToken } from '../../middleware/verifyToken.js';
// import {
//   getOrCreateChat,
//   sendMessage,
//   getPostChats,
//   getMyChats,
// } from '../../controllers/post/chatController.js';

// const router = express.Router();

// // My chats across all posts (applicant dashboard)
// router.get('/my-chats', verifyToken, getMyChats);

// // All chats on a specific post (post-owner view)
// router.get('/:postId/chats', verifyToken, getPostChats);

// // Get or create a 1:1 chat between currentUser and participantId on a post
// router.get('/:postId/chat/:participantId', verifyToken, getOrCreateChat);

// // Send a message in a chat
// router.post('/:postId/chat/:participantId/send', verifyToken, sendMessage);

// export default router;



import express from 'express';
import { verifyToken } from '../../middleware/verifyToken.js';
import {
  getOrCreateChat,
  getMessages,
  sendMessage,
  markAsRead,
  deleteMessage,
  getPostChats,
  getMyChats,
  getUnreadCount,
} from '../../controllers/post/chatController.js';

const router = express.Router();

router.get('/my-chats', verifyToken, getMyChats);
router.get('/my-chats/unread-count', verifyToken, getUnreadCount);

router.get('/:postId/chats', verifyToken, getPostChats);
router.get('/:postId/chat/:participantId', verifyToken, getOrCreateChat);
router.get('/:postId/chat/:participantId/messages', verifyToken, getMessages);
router.post('/:postId/chat/:participantId/send', verifyToken, sendMessage);
router.patch('/:postId/chat/:participantId/read', verifyToken, markAsRead);
router.delete('/:postId/chat/:participantId/messages/:messageId', verifyToken, deleteMessage);

export default router;
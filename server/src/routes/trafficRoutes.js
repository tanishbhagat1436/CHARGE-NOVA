import express from 'express';
import { getBatchTrafficFlow } from '../controllers/trafficController.js';

const router = express.Router();

router.post('/flow', getBatchTrafficFlow);

export default router;

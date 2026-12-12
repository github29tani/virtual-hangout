import type { Request, Response } from 'express';
import { pollService } from '../services/pollService.js';
import { emitToRoom } from '../utils/socketEmit.js';

export async function createPoll(req: Request, res: Response) {
  try {
    const poll = await pollService.createPoll(req.params.roomId, req.user!.id, req.body);
    emitToRoom(req, 'poll:created', { roomId: req.params.roomId, poll });
    res.status(201).json({ success: true, data: poll });
  } catch (e: any) {
    res.status(e.status ?? 400).json({ success: false, error: { code: e.code ?? 'BAD_REQUEST', message: e.message } });
  }
}

export async function getActivePoll(req: Request, res: Response) {
  try {
    const poll = await pollService.getActivePoll(req.params.roomId, req.user!.id);
    res.json({ success: true, data: poll });
  } catch (e: any) {
    res.status(e.status ?? 400).json({ success: false, error: { code: e.code ?? 'BAD_REQUEST', message: e.message } });
  }
}

export async function votePoll(req: Request, res: Response) {
  try {
    const poll = await pollService.vote(req.params.roomId, req.params.pollId, req.user!.id, req.body.optionId);
    emitToRoom(req, 'poll:updated', { roomId: req.params.roomId, poll });
    res.json({ success: true, data: poll });
  } catch (e: any) {
    res.status(e.status ?? 400).json({ success: false, error: { code: e.code ?? 'BAD_REQUEST', message: e.message } });
  }
}

export async function closePoll(req: Request, res: Response) {
  try {
    const poll = await pollService.closePoll(req.params.roomId, req.params.pollId, req.user!.id);
    emitToRoom(req, 'poll:closed', { roomId: req.params.roomId, poll });
    res.json({ success: true, data: poll });
  } catch (e: any) {
    res.status(e.status ?? 400).json({ success: false, error: { code: e.code ?? 'BAD_REQUEST', message: e.message } });
  }
}

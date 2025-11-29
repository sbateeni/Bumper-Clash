import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';
import { Vector2, SkinType } from '../types';

let supabase: SupabaseClient | null = null;
let roomChannel: RealtimeChannel | null = null;

export const initSupabase = (url: string, key: string) => {
  if (!url || !key) return false;
  try {
    supabase = createClient(url, key);
    return true;
  } catch (e) {
    console.error("Supabase init failed", e);
    return false;
  }
};

export const joinGameRoom = (roomId: string, onPlayerUpdate: (payload: any) => void) => {
  if (!supabase) return null;

  // Cleanup old channel if exists
  if (roomChannel) {
    supabase.removeChannel(roomChannel);
  }

  roomChannel = supabase.channel(roomId, {
    config: {
      broadcast: { self: false },
    },
  });

  roomChannel
    .on('broadcast', { event: 'player-pos' }, (payload) => {
      onPlayerUpdate(payload.payload);
    })
    .subscribe((status) => {
      if (status !== 'SUBSCRIBED') {
         console.log('Channel status:', status);
      }
    });

  return roomChannel;
};

export const broadcastPlayerUpdate = (
  id: string, 
  position: Vector2, 
  angle: number, 
  skin: SkinType, 
  color: string
) => {
  if (!roomChannel) return;

  roomChannel.send({
    type: 'broadcast',
    event: 'player-pos',
    payload: { id, position, angle, skin, color, timestamp: Date.now() },
  });
};

export const leaveGameRoom = () => {
  if (roomChannel && supabase) {
    supabase.removeChannel(roomChannel);
    roomChannel = null;
  }
};
import React, { useEffect, useState } from 'react';
import { GameStats, CommentaryType } from '../types';
import { generateCommentary } from '../services/geminiService';

interface CommentatorProps {
  eventTrigger: { type: CommentaryType; timestamp: number; context?: string } | null;
  stats: GameStats;
}

export const Commentator: React.FC<CommentatorProps> = ({ eventTrigger, stats }) => {
  const [commentary, setCommentary] = useState<string>("مرحباً بكم في حلبة الموت! استعدوا للصدام!");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!eventTrigger) return;

    const fetchCommentary = async () => {
      setLoading(true);
      const text = await generateCommentary({
        type: eventTrigger.type,
        stats: stats,
        context: eventTrigger.context
      });
      if (text) {
        setCommentary(text);
      }
      setLoading(false);
    };

    fetchCommentary();
  }, [eventTrigger]); // Dependencies intentionally simplified to trigger only on new object ref

  return (
    <div className="absolute top-20 left-1/2 transform -translate-x-1/2 w-11/12 max-w-2xl pointer-events-none z-20">
      <div className={`
        bg-black/60 backdrop-blur-md border border-yellow-500/50 rounded-xl p-4 text-center shadow-lg transition-all duration-300
        ${loading ? 'opacity-80 scale-95' : 'opacity-100 scale-100'}
      `}>
        <div className="flex items-center justify-center gap-2 mb-1">
          <span className="animate-pulse w-3 h-3 rounded-full bg-red-600"></span>
          <p className="text-yellow-400 text-xs font-bold uppercase tracking-widest">المعلق الذكي (Gemini)</p>
        </div>
        <p className="text-white text-lg md:text-xl font-bold leading-relaxed drop-shadow-md">
          "{commentary}"
        </p>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { GameStats, GameStatus, Difficulty, SkinType } from '../types';
import { initSupabase } from '../services/supabaseClient';

interface UIOverlayProps {
  status: GameStatus;
  stats: GameStats;
  currentAmmo: number;
  currentAmmoType: 'NORMAL' | 'FREEZE' | null;
  onSelectMode: (mode: 'SINGLE' | 'MULTI') => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onNextLevel: () => void;
  onRestart: () => void;
  onFire: () => void;
  hasSave?: boolean;
  onResetSave?: () => void;
  onOpenSettings: () => void;
  onCloseSettings: () => void;
  onToggleSound: () => void;
  onSelectSkin: (skin: SkinType) => void;
  isSettingsOpen: boolean;
  soundEnabled: boolean;
  playerSkin: SkinType;
  onMultiplayerStart: () => void;
}

export const UIOverlay: React.FC<UIOverlayProps> = ({ 
  status, stats, currentAmmo, currentAmmoType, 
  onSelectMode, onSelectDifficulty, onNextLevel, onRestart, onFire,
  hasSave, onResetSave, onOpenSettings, onCloseSettings, onToggleSound, onSelectSkin,
  isSettingsOpen, soundEnabled, playerSkin, onMultiplayerStart
}) => {
  const [showMultiplayerConfig, setShowMultiplayerConfig] = useState(false);
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseKey, setSupabaseKey] = useState('');
  const [connectionError, setConnectionError] = useState('');

  const handleConnectMultiplayer = () => {
    if (!supabaseUrl || !supabaseKey) {
      setConnectionError('يرجى إدخال الرابط والمفتاح');
      return;
    }
    const success = initSupabase(supabaseUrl, supabaseKey);
    if (success) {
      onMultiplayerStart();
      setShowMultiplayerConfig(false);
    } else {
      setConnectionError('فشل الاتصال، تحقق من البيانات');
    }
  };

  // Fire Button Component for Mobile
  const MobileControls = () => (
    <div className="absolute bottom-8 right-8 md:hidden z-40">
      <button 
        className={`w-20 h-20 rounded-full border-4 ${currentAmmo > 0 ? 'bg-red-600 border-red-400 animate-pulse' : 'bg-gray-700 border-gray-500'} flex items-center justify-center shadow-lg active:scale-95 transition-transform touch-manipulation`}
        onTouchStart={(e) => { e.preventDefault(); onFire(); }}
        onClick={onFire}
      >
        <span className="text-2xl">🔥</span>
      </button>
    </div>
  );

  // Settings Modal
  if (isSettingsOpen) {
    return (
      <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center z-50 p-4">
        <div className="bg-gray-800 p-8 rounded-xl border border-gray-600 w-full max-w-md shadow-2xl">
          <h2 className="text-3xl font-bold text-white mb-6 text-center">الإعدادات</h2>
          
          <div className="flex items-center justify-between mb-6">
            <span className="text-xl text-gray-200">الصوت</span>
            <button 
              onClick={onToggleSound}
              className={`px-4 py-2 rounded font-bold ${soundEnabled ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}
            >
              {soundEnabled ? 'مفعل' : 'مكتوم'}
            </button>
          </div>

          <div className="mb-6">
            <span className="text-xl text-gray-200 block mb-2">شكل المركبة</span>
            <div className="grid grid-cols-2 gap-2">
              {(['CLASSIC', 'SPORT', 'TANK', 'FUTURE'] as SkinType[]).map(skin => (
                 <button 
                   key={skin}
                   onClick={() => onSelectSkin(skin)}
                   className={`p-2 rounded border ${playerSkin === skin ? 'bg-blue-600 border-blue-400' : 'bg-gray-700 border-gray-600'}`}
                 >
                   {skin === 'CLASSIC' && 'كلاسيكي'}
                   {skin === 'SPORT' && 'رياضي'}
                   {skin === 'TANK' && 'مدرعة'}
                   {skin === 'FUTURE' && 'مستقبلي'}
                 </button>
              ))}
            </div>
          </div>

          <div className="border-t border-gray-700 my-4"></div>

          <button 
            onClick={onCloseSettings}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-lg"
          >
            عودة للعب
          </button>
          
          {(status === GameStatus.PAUSED || status === GameStatus.PLAYING) && (
            <button 
              onClick={() => { onCloseSettings(); onRestart(); }}
              className="w-full py-3 mt-3 bg-red-900/50 hover:bg-red-800 text-red-200 text-sm font-bold rounded-lg"
            >
              انهاء اللعبة والعودة للقائمة
            </button>
          )}
        </div>
      </div>
    );
  }

  // Multiplayer Config Modal
  if (showMultiplayerConfig) {
    return (
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex items-center justify-center z-50 p-6">
        <div className="bg-gray-800 p-6 rounded-xl border border-blue-500 w-full max-w-lg text-right">
           <h3 className="text-2xl font-bold text-white mb-4">إعدادات الاتصال (Supabase)</h3>
           <p className="text-gray-300 mb-4 text-sm">
             للعب الجماعي، تحتاج إلى مشروع Supabase نشط. أدخل بيانات المشروع أدناه:
           </p>
           
           <div className="space-y-4 mb-6">
             <div>
               <label className="block text-gray-400 text-xs mb-1">Supabase URL</label>
               <input 
                 type="text" 
                 value={supabaseUrl}
                 onChange={(e) => setSupabaseUrl(e.target.value)}
                 placeholder="https://xyz.supabase.co"
                 className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-white text-sm"
               />
             </div>
             <div>
               <label className="block text-gray-400 text-xs mb-1">Supabase Anon Key</label>
               <input 
                 type="text" 
                 value={supabaseKey}
                 onChange={(e) => setSupabaseKey(e.target.value)}
                 placeholder="eyJh..."
                 className="w-full bg-gray-900 border border-gray-600 rounded p-2 text-white text-sm"
               />
             </div>
             {connectionError && <p className="text-red-400 text-sm font-bold">{connectionError}</p>}
           </div>

           <div className="flex gap-3">
             <button 
               onClick={handleConnectMultiplayer}
               className="flex-1 py-2 bg-blue-600 rounded text-white font-bold hover:bg-blue-500"
             >
               اتصال وبدء اللعب
             </button>
             <button 
               onClick={() => setShowMultiplayerConfig(false)}
               className="px-4 py-2 bg-gray-700 rounded text-gray-300 font-bold hover:bg-gray-600"
             >
               إلغاء
             </button>
           </div>
           
           <div className="mt-4 pt-4 border-t border-gray-700 text-center">
             <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-blue-400 text-xs hover:underline">
               ليس لديك حساب؟ أنشئ مشروعاً مجانياً على Supabase.com
             </a>
           </div>
        </div>
      </div>
    );
  }

  if (status === GameStatus.PLAYING || status === GameStatus.PAUSED) {
    const mins = Math.floor(Math.max(0, stats.timeLeft) / 60);
    const secs = Math.floor(Math.max(0, stats.timeLeft) % 60);
    const timeString = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
    const timerColor = stats.timeLeft < 10 ? 'text-red-500 animate-pulse' : 'text-white';

    return (
      <>
        <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start pointer-events-none z-10">
          <div className="flex flex-col gap-2">
             <div className="flex gap-2">
                <div className="bg-gray-800/80 p-3 rounded-lg border border-blue-500 shadow-lg pointer-events-auto">
                  <p className="text-gray-400 text-xs uppercase font-bold">النقاط</p>
                  <p className="text-2xl font-black text-white">{stats.score}</p>
                </div>
                {!stats.isMultiplayer && (
                  <div className="bg-gray-800/80 p-3 rounded-lg border border-purple-500 shadow-lg pointer-events-auto">
                    <p className="text-gray-400 text-xs uppercase font-bold">المرحلة</p>
                    <p className="text-xl font-black text-white">{stats.level} <span className="text-xs text-gray-400">({stats.difficulty})</span></p>
                  </div>
                )}
                {stats.isMultiplayer && (
                  <div className="bg-purple-900/80 p-3 rounded-lg border border-purple-400 shadow-lg animate-pulse">
                    <p className="text-white text-sm font-bold">🟢 مباشر (Online)</p>
                  </div>
                )}
             </div>
             
             {currentAmmoType && (
               <div className={`p-2 rounded-lg border-2 shadow-lg flex items-center gap-3 animate-bounce-in
                  ${currentAmmoType === 'FREEZE' ? 'bg-cyan-900/80 border-cyan-400' : 'bg-orange-900/80 border-orange-400'}`}>
                 <span className="text-2xl">{currentAmmoType === 'FREEZE' ? '❄️' : '🔫'}</span>
                 <div>
                   <p className="text-xs font-bold text-white uppercase">{currentAmmoType === 'FREEZE' ? 'تجميد' : 'ذخيرة'}</p>
                   <p className="text-xl font-black text-white">x{currentAmmo}</p>
                   <p className="text-[10px] text-gray-300">اضغط SPACE / E</p>
                 </div>
               </div>
             )}
          </div>
          
          <div className="flex flex-col items-end gap-2">
             <div className="bg-gray-900/90 p-3 rounded-lg border border-yellow-500 shadow-xl min-w-[100px] text-center">
                <p className="text-gray-400 text-xs uppercase font-bold mb-1">الوقت المتبقي</p>
                <p className={`text-3xl font-mono font-black ${timerColor}`}>{timeString}</p>
             </div>

             <button 
               onClick={onOpenSettings}
               className="pointer-events-auto bg-gray-700 hover:bg-gray-600 text-white p-2 rounded-lg border border-gray-500 shadow-lg active:scale-95"
             >
               ⚙️ إعدادات
             </button>
          </div>
        </div>
        <MobileControls />
      </>
    );
  }

  // 1. First Screen: Mode Select
  // FIXED: Simplified logic to avoid loop
  if (status === GameStatus.MODE_SELECT) {
    return (
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-50">
        <h1 className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 mb-8 drop-shadow-[0_0_15px_rgba(59,130,246,0.5)]">
          صراع السيارات
        </h1>
        
        <div className="flex flex-col md:flex-row gap-6 w-full max-w-2xl">
            <button 
              onClick={() => onSelectMode('SINGLE')}
              className="flex-1 p-8 bg-blue-900/40 hover:bg-blue-800 border-2 border-blue-500 rounded-2xl transition-all hover:scale-105 group"
            >
              <div className="text-4xl mb-2">👤</div>
              <h2 className="text-2xl font-bold text-white group-hover:text-blue-300">لعب فردي</h2>
              <p className="text-gray-400 text-sm mt-2">نافس الذكاء الاصطناعي واجتز المراحل</p>
            </button>

            <button 
              onClick={() => setShowMultiplayerConfig(true)}
              className="flex-1 p-8 bg-purple-900/40 hover:bg-purple-800 border-2 border-purple-500 rounded-2xl transition-all hover:scale-105 group"
            >
              <div className="text-4xl mb-2">👥</div>
              <h2 className="text-2xl font-bold text-white group-hover:text-purple-300">لعب جماعي</h2>
              <p className="text-gray-400 text-sm mt-2">اونلاين ضد لاعبين حقيقيين</p>
            </button>
        </div>
        
        <button 
            onClick={onOpenSettings}
            className="mt-8 text-gray-500 hover:text-white underline text-sm"
        >
            تخصيص اللعبة (الإعدادات)
        </button>
      </div>
    );
  }

  // 2. Difficulty Select
  if (status === GameStatus.MENU) {
    return (
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-6 z-50">
        <h2 className="text-3xl text-yellow-500 font-bold mb-8">اختر مستوى الصعوبة</h2>

        {hasSave && (
          <div className="mb-6 bg-blue-900/30 border border-blue-500/50 p-4 rounded-lg animate-fade-in">
             <p className="text-blue-200 mb-2">لديك مرحلة محفوظة: <strong>مستوى {stats.level} ({stats.difficulty})</strong></p>
             <button 
               onClick={onResetSave}
               className="px-4 py-2 bg-red-900/40 text-red-300 text-xs rounded hover:bg-red-800/60 mt-2"
             >
               حذف التقدم والبدء من الصفر
             </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl">
           <button onClick={() => onSelectDifficulty('EASY')} className="p-6 bg-green-900/50 hover:bg-green-800 border-2 border-green-600 rounded-xl transition-all hover:scale-105">
             <h3 className="text-2xl font-bold text-green-400">سهل</h3>
             <p className="text-gray-400 text-sm">10 مراحل</p>
             {hasSave && stats.difficulty === 'EASY' && <span className="block mt-2 text-xs text-white bg-green-600/50 rounded px-2 py-1">متابعة اللعب</span>}
           </button>
           <button onClick={() => onSelectDifficulty('MEDIUM')} className="p-6 bg-yellow-900/50 hover:bg-yellow-800 border-2 border-yellow-600 rounded-xl transition-all hover:scale-105">
             <h3 className="text-2xl font-bold text-yellow-400">متوسط</h3>
             <p className="text-gray-400 text-sm">10 مراحل</p>
             {hasSave && stats.difficulty === 'MEDIUM' && <span className="block mt-2 text-xs text-white bg-yellow-600/50 rounded px-2 py-1">متابعة اللعب</span>}
           </button>
           <button onClick={() => onSelectDifficulty('HARD')} className="p-6 bg-red-900/50 hover:bg-red-800 border-2 border-red-600 rounded-xl transition-all hover:scale-105">
             <h3 className="text-2xl font-bold text-red-400">صعب</h3>
             <p className="text-gray-400 text-sm">10 مراحل</p>
             {hasSave && stats.difficulty === 'HARD' && <span className="block mt-2 text-xs text-white bg-red-600/50 rounded px-2 py-1">متابعة اللعب</span>}
           </button>
           <button onClick={() => onSelectDifficulty('IMPOSSIBLE')} className="p-6 bg-purple-900/50 hover:bg-purple-800 border-2 border-purple-600 rounded-xl transition-all hover:scale-105 relative overflow-hidden group">
             <h3 className="text-2xl font-bold text-purple-300 relative z-10">المستحيل</h3>
             <p className="text-gray-400 text-sm relative z-10">للمجانين فقط</p>
             {hasSave && stats.difficulty === 'IMPOSSIBLE' && <span className="block mt-2 text-xs text-white bg-purple-600/50 rounded px-2 py-1 relative z-10">متابعة اللعب</span>}
           </button>
        </div>
        
        <button 
           onClick={() => onRestart()} 
           className="mt-8 text-gray-500 hover:text-white text-sm"
        >
           &larr; رجوع
        </button>
      </div>
    );
  }

  if (status === GameStatus.LEVEL_COMPLETE) {
    return (
      <div className="absolute inset-0 bg-blue-900/90 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 z-50">
        <h2 className="text-5xl font-black text-white mb-4 drop-shadow-lg">تم اجتياز المرحلة!</h2>
        <div className="text-2xl text-blue-200 mb-8 font-bold">
           مستوى {stats.level} مكتمل
        </div>
        <p className="text-white mb-4">النقاط: {stats.score}</p>
        <button 
          onClick={onNextLevel}
          className="px-10 py-4 bg-yellow-500 hover:bg-yellow-400 text-black font-black rounded-full text-xl transition-transform hover:scale-105 shadow-xl ring-4 ring-yellow-500/30"
        >
          المرحلة التالية &uarr;
        </button>
      </div>
    );
  }

  if (status === GameStatus.VICTORY) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-yellow-600 to-yellow-900 flex flex-col items-center justify-center text-center p-6 z-50">
        <h1 className="text-6xl md:text-9xl font-black text-white mb-4 drop-shadow-lg animate-bounce">🏆 فوز ساحق!</h1>
        <p className="text-2xl text-yellow-100 mb-8 max-w-md">
          لقد أنهيت جميع المراحل في صعوبة {stats.difficulty}!
        </p>
        <div className="bg-black/40 p-6 rounded-2xl mb-8 border border-yellow-400/50">
           <p className="text-yellow-400 font-bold text-4xl">{stats.score} نقطة</p>
        </div>
        <button 
          onClick={onRestart}
          className="px-8 py-3 bg-white text-yellow-900 hover:bg-gray-100 font-bold rounded-full text-lg shadow-xl"
        >
          القائمة الرئيسية
        </button>
      </div>
    );
  }

  if (status === GameStatus.GAME_OVER) {
    return (
      <div className="absolute inset-0 bg-red-950/95 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 z-50">
        <h2 className="text-6xl font-black text-red-500 mb-2 drop-shadow-lg">انتهت اللعبة!</h2>
        <div className="text-xl text-red-200 mb-8">
          وصلت للمستوى {stats.level}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-8 w-full max-w-sm">
          <div className="bg-black/40 p-4 rounded-lg">
            <p className="text-gray-400 text-xs uppercase">النتيجة</p>
            <p className="text-3xl font-bold text-white">{stats.score}</p>
          </div>
          <div className="bg-black/40 p-4 rounded-lg">
             <p className="text-gray-400 text-xs uppercase">الوقت</p>
             <p className="text-3xl font-bold text-white">{Math.floor(stats.timeSurvived)}s</p>
          </div>
        </div>

        <button 
          onClick={onRestart}
          className="px-8 py-3 bg-white text-red-900 hover:bg-gray-100 font-bold rounded-full text-lg transition-transform hover:scale-105 shadow-xl"
        >
          إعادة المحاولة
        </button>
        <button 
          onClick={() => { onResetSave ? onResetSave() : onRestart(); }} 
          className="mt-4 text-gray-400 hover:text-white text-sm underline"
        >
          العودة للقائمة الرئيسية
        </button>
      </div>
    );
  }

  return null;
};
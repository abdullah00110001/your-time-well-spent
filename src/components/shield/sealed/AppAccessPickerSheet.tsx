import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, ShieldAlert, Check, Lock, Clock, Sparkles } from 'lucide-react';
import { useSealed } from './store';
import { AppItem } from './types';

interface AppAccessPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  allowedIds: string[];
  onChangeAllowed: (newAllowed: string[]) => void;
}

export const AppAccessPickerSheet: React.FC<AppAccessPickerSheetProps> = ({
  isOpen,
  onClose,
  allowedIds,
  onChangeAllowed,
}) => {
  const { apps } = useSealed();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  if (!isOpen) return null;

  const categories = ['all', 'Social', 'Productivity', 'Entertainment', 'Utilities', 'System'];

  const filteredApps = apps.filter(app => {
    const matchesSearch = app.name.toLowerCase().includes(search.toLowerCase());
    const matchesCat = selectedCategory === 'all' || app.category.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCat;
  });

  const toggleApp = (id: string) => {
    if (allowedIds.includes(id)) {
      onChangeAllowed(allowedIds.filter(x => x !== id));
    } else {
      onChangeAllowed([...allowedIds, id]);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-sm">
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 250 }}
          className="w-full max-w-md h-[88vh] bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl flex flex-col text-slate-100 overflow-hidden"
        >
          {/* Header */}
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400" />
                Customize App Allowlist
              </h3>
              <p className="text-xs text-slate-400">
                {allowedIds.length} allowed • {apps.length - allowedIds.length} strictly sealed
              </p>
            </div>
            <button onClick={onClose} className="p-2 rounded-full bg-slate-800 text-slate-400 hover:text-slate-200">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Search & Categories */}
          <div className="p-4 border-b border-slate-800 space-y-3 bg-slate-900/60">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-500" />
              <input
                type="text"
                placeholder="Search apps..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-slate-800/80 rounded-xl text-xs text-slate-200 placeholder:text-slate-500 border border-slate-700/60 focus:outline-none focus:border-sky-500"
              />
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {categories.map(c => (
                <button
                  key={c}
                  onClick={() => setSelectedCategory(c)}
                  className={`px-3 py-1 rounded-full text-xs capitalize whitespace-nowrap transition-colors ${
                    selectedCategory === c
                      ? 'bg-sky-500 text-white font-medium'
                      : 'bg-slate-800/60 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* App List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {filteredApps.map(app => {
              const isAllowed = allowedIds.includes(app.id);
              return (
                <div
                  key={app.id}
                  onClick={() => toggleApp(app.id)}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                    isAllowed
                      ? 'bg-emerald-500/10 border-emerald-500/30'
                      : 'bg-slate-800/30 border-slate-800/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs text-white shadow-sm"
                      style={{ backgroundColor: app.color }}
                    >
                      {app.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-200">{app.name}</span>
                        {app.risky && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400">
                            <ShieldAlert className="w-2.5 h-2.5" /> Risky
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 capitalize">{app.category}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isAllowed ? (
                      <span className="flex items-center gap-1 text-xs text-emerald-400 font-medium">
                        <Check className="w-4 h-4" /> Allowed
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Lock className="w-3.5 h-3.5" /> Sealed
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer Save */}
          <div className="p-4 border-t border-slate-800 bg-slate-900/90">
            <button
              onClick={onClose}
              className="w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-semibold text-sm transition-all"
            >
              Done Selecting ({allowedIds.length} Allowed)
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

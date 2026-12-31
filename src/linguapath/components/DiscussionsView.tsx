import { useState } from 'react';
import { Flag, Heart, MessageCircle, Plus, Search, Send } from 'lucide-react';
import { useLinguaPath } from '../context/LinguaPathContext';
import type { DiscussionPost } from '../types';
import { ArabicKeyboard } from './ArabicKeyboard';

export function DiscussionsView() {
  const {
    state,
    createDiscussion,
    addDiscussionReply,
    toggleDiscussionLike,
    reportDiscussion,
    showToast,
  } = useLinguaPath();

  const [channel, setChannel] = useState<'all' | DiscussionPost['channel']>('all');
  const [search, setSearch] = useState('');
  const [showCompose, setShowCompose] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);

  const [postChannel, setPostChannel] = useState<DiscussionPost['channel']>('english');
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const filtered = state.discussions.filter((p) => {
    if (channel !== 'all' && p.channel !== channel) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q) || p.authorName.toLowerCase().includes(q);
  });

  const handlePublish = () => {
    if (!postTitle.trim() || !postBody.trim()) {
      showToast('Please add both a title and your question or message.', 'info');
      return;
    }
    createDiscussion({ channel: postChannel, title: postTitle.trim(), body: postBody.trim() });
    setPostTitle('');
    setPostBody('');
    setShowCompose(false);
  };

  return (
    <div className="qt-animate-in space-y-5 pb-8">
      <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0A1D47]">Language Discussions &amp; Community</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask grammar questions, share writing tips, and exchange phrases across Arabic, English, and Bilingual groups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCompose((s) => !s)}
          className="inline-flex items-center gap-1.5 self-start rounded-full bg-amber-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>{showCompose ? 'Close Composer' : 'Start New Topic'}</span>
        </button>
      </header>

      {showCompose && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <div className="flex flex-wrap gap-2">
            {(['arabic', 'english', 'bilingual', 'direct'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setPostChannel(c);
                  if (c === 'arabic') setShowKeyboard(true);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize ${
                  postChannel === c ? 'bg-amber-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                {c === 'direct' ? '1:1 Study Note' : `${c} Channel`}
              </button>
            ))}
          </div>
          <input
            dir={postChannel === 'arabic' ? 'rtl' : 'ltr'}
            type="text"
            value={postTitle}
            onChange={(e) => setPostTitle(e.target.value)}
            placeholder={postChannel === 'arabic' ? 'عنوان النقاش...' : 'Topic headline...'}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold"
          />
          <textarea
            dir={postChannel === 'arabic' ? 'rtl' : 'ltr'}
            rows={3}
            value={postBody}
            onChange={(e) => setPostBody(e.target.value)}
            placeholder={postChannel === 'arabic' ? 'اكتب سؤالك أو مشاركتك هنا...' : 'Share your question, phrase, or tip...'}
            className={`w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm ${
              postChannel === 'arabic' ? 'font-arabic text-lg' : ''
            }`}
          />
          {showKeyboard && (
            <ArabicKeyboard
              onInsert={(ch) => setPostBody((b) => b + ch)}
              onBackspace={() => setPostBody((b) => b.slice(0, -1))}
            />
          )}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowKeyboard((s) => !s)}
              className="text-xs font-bold text-emerald-700 hover:underline"
            >
              {showKeyboard ? 'Hide Arabic Keyboard' : 'Arabic Keyboard'}
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="rounded-full bg-[#0A1D47] px-5 py-2 text-xs font-bold text-white hover:bg-blue-900"
            >
              Post Discussion
            </button>
          </div>
        </section>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'arabic', 'english', 'bilingual', 'direct'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setChannel(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold capitalize transition ${
                channel === c ? 'bg-[#0A1D47] text-white' : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {c === 'direct' ? '1:1 Notes' : c}
            </button>
          ))}
        </div>
        <div className="relative flex-1 sm:max-w-xs sm:ml-auto">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search discussions..."
            className="w-full rounded-full border border-slate-300 bg-white py-2 pl-9 pr-4 text-xs"
          />
        </div>
      </div>

      {/* Posts List */}
      <div className="space-y-4">
        {filtered.map((post) => {
          const isAr = /[\u0600-\u06FF]/.test(post.title + post.body);
          return (
            <article key={post.id} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500">
                    <span className="capitalize text-amber-700">{post.channel}</span> · {post.authorName} ({post.authorCountry}) · {post.createdAt}
                  </p>
                  <h3 dir={isAr ? 'rtl' : 'ltr'} className={`mt-1 text-lg font-extrabold text-[#0A1D47] ${isAr ? 'font-arabic text-2xl' : ''}`}>
                    {post.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => reportDiscussion(post.id)}
                  title="Report post"
                  className={`rounded-full p-1.5 transition ${
                    post.reported ? 'text-rose-600 bg-rose-50' : 'text-slate-400 hover:bg-slate-100 hover:text-rose-600'
                  }`}
                >
                  <Flag className="h-4 w-4" />
                </button>
              </div>

              <p dir={isAr ? 'rtl' : 'ltr'} className={`text-sm leading-relaxed text-slate-700 ${isAr ? 'font-arabic text-xl leading-loose' : ''}`}>
                {post.body}
              </p>

              <div className="flex items-center gap-4 border-t border-slate-100 pt-3 text-xs font-bold text-slate-600">
                <button
                  type="button"
                  onClick={() => toggleDiscussionLike(post.id)}
                  className={`inline-flex items-center gap-1.5 transition ${post.likedByMe ? 'text-rose-600' : 'hover:text-rose-600'}`}
                >
                  <Heart className={`h-4 w-4 ${post.likedByMe ? 'fill-current' : ''}`} />
                  <span>{post.likes}</span>
                </button>
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4" />
                  <span>{post.replies.length} Replies</span>
                </span>
              </div>

              {post.replies.length > 0 && (
                <div className="space-y-2 rounded-2xl bg-slate-50 p-3">
                  {post.replies.map((r) => (
                    <div key={r.id} className="text-xs">
                      <span className="font-bold text-[#0A1D47]">{r.authorName}</span>{' '}
                      <span className="text-slate-400">· {r.createdAt}</span>
                      <p dir={/[\u0600-\u06FF]/.test(r.text) ? 'rtl' : 'ltr'} className="mt-0.5 text-slate-700">
                        {r.text}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyDrafts[post.id] || ''}
                  onChange={(e) => setReplyDrafts((p) => ({ ...p, [post.id]: e.target.value }))}
                  placeholder="Write a helpful reply..."
                  className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = (replyDrafts[post.id] || '').trim();
                    if (!txt) return;
                    addDiscussionReply(post.id, txt);
                    setReplyDrafts((p) => ({ ...p, [post.id]: '' }));
                  }}
                  aria-label="Send reply"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#1D4ED8] text-white hover:bg-blue-800"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

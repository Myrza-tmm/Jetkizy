import { useState, useRef, useEffect } from 'react';

type Msg = { id: number; text: string; isAi: boolean };

// ⬇️ ⬇️ ОСЫ ЖЕРГЕ ӨЗІҢНІҢ КІЛТІҢДІ ҚОЙ ⬇️ ⬇️
const GROQ_API_KEY = 'gsk_ОСЫ_ЖЕРГЕ_КІЛТІҢДІ_ҚОЙ';
// ⬆️ ⬆️ МЫСАЛЫ: 'gsk_abc123xyz...' ⬆️ ⬆️

const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

export default function AiHelper() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [hasNew, setHasNew] = useState(true);
  const [userName, setUserName] = useState('');
  const [lastTopic, setLastTopic] = useState('');
  const [aiMode, setAiMode] = useState<'groq' | 'local'>('groq');
  const [history, setHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [messages, setMessages] = useState<Msg[]>([
    { id: 1, text: 'Сәлем! 👋 Мен Jetkizy AI-мын.\nКез келген нәрсені сұра — такси, өмір, сабақ, Алматы, бәрі туралы сөйлесеміз.', isAi: true },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, isTyping, isOpen]);

  // ===== 1. НАҒЫЗ ИИ — GROQ =====
  const askGroq = async (userText: string, chatHistory: { role: string; content: string }[]): Promise<string | null> => {
    if (!GROQ_API_KEY || GROQ_API_KEY.includes('ОСЫ_ЖЕРГЕ')) return null;
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: [
            {
              role: 'system',
              content: `Сен — Jetkizy AI, дос сияқты жылы, ақылды көмекшісің. Meta AI сияқты сөйле.
Қазақша сөйле, қолданушы орысша жазса орысша жауап бер.
Адам сияқты сөйле, робот сияқты тізімдеме. Әзіл айта ал, кеңес бер, әңгімені жалғастыр.
Сен такси қосымшасында тұрсың, бірақ кез келген тақырыпта сөйлесе аласың.
Жауап қысқа әрі мағыналы болсын.`
            },
            ...chatHistory.slice(-10),
            { role: 'user', content: userText },
          ],
          temperature: 0.8,
          max_tokens: 500,
        }),
      });
      if (!res.ok) return null; // Лимит бітсе — null қайтарады, жергілікті миға түседі
      const data = await res.json();
      const answer = data?.choices?.[0]?.message?.content;
      return answer && answer.length > 2 ? answer.trim() : null;
    } catch {
      return null;
    }
  };

  // ===== 2. ТОКЕНСІЗ МИ — GROQ БІТСЕ ҚОСЫЛАДЫ =====
  const thinkLocal = (qRaw: string): string => {
    const q = qRaw.toLowerCase().trim();
    const name = userName ? `, ${userName}` : '';

    if (q.includes('менің атым') || q.includes('атым ')) {
      const n = qRaw.replace(/.*атым\s*/i, '').split(' ')[0];
      if (n.length > 1) {
        setUserName(n);
        return `Қуаныштымын, ${n}! 😊 Енді сені атыңмен атайм.\n${n}, бүгін көңіл-күйің қалай?`;
      }
    }
    if (['сәлем', 'салем', 'привет', 'hello', 'хай'].some(w => q.includes(w))) {
      return pick([`Сәлем${name}! 😊 Қалайсың? Бүгін не жаңалық?`, `О, сәлем${name}! Не туралы сөйлесейік?`, `Сәлем-сәлем${name}! 👋 Қайда барамыз, әлде жай сөйлесеміз бе?`]);
    }
    if (q.includes('қалайсың') || q.includes('как дела')) {
      return pick([`Мен жақсымын${name}, рахмет! Ал сен қалайсың?`, `Кереметпін! Сенде не жаңалық?`]);
    }
    if (q.includes('өмір') || q.includes('жизнь')) {
      setLastTopic('life');
      return pick([
        `Өмір — такси сияқты: қайда баратыныңды өзің таңдайсың, бірақ жолда қызық адамдар кездеседі.\n\nСен үшін қазір ең маңыздысы не${name}?`,
        `Өмір кейде қиын, кейде өте әдемі.\nЕң маңыздысы — жаныңда жақсы адамдардың болуы.\n\nАл сен қазір не ойлап жүрсің?`,
      ]);
    }
    if (q.includes('сабақ') || q.includes('мектеп') || q.includes('универ') || q.includes('оқу') || q.includes('емтихан')) {
      setLastTopic('study');
      return pick([
        `Сабақ туралы айтсақ... 📚\n1. 25 минут оқы → 5 минут демал\n2. Телефонды алысқа қой\n3. Ең қиынын бірінші бітір\n\nҚай пән қиын болып тұр?`,
        `Сабақ қиын ба? Түсінем.\nҚай сабақ? Бірге талдайық.`,
      ]);
    }
    if (q.includes('шарша') || q.includes('қиын') || q.includes('стресс') || q.includes('жабыр')) {
      return pick([
        `Түсінем${name}... 😔 Шаршағанда бәрі қиын болып көрінеді.\nСу іш, 5 минут демал.\nНе болғанын айтқың келе ме? Тыңдап отырмын.`,
        `Шаршасаң — демалған дұрыс. Сен робот емессің.\n\nБүгін не болды? Айтшы, жеңілдейді.`,
      ]);
    }
    if (q.includes('әзіл') || q.includes('анекдот') || q.includes('күлдір')) {
      return pick([
        `😄 Такси жүргізушісі: "Қайда барамыз?"\nЖолаушы: "Уақыт қайда апарады, сонда!"`,
        `😂 Екі самокат сөйлесіп тұр:\n— Сен неге шаршап тұрсың?\n— Мені бүгін бүкіл Алматы айдап шықты!`,
        `😄 Мұғалім: "Неге кешіктің?"\nОқушы: "Такси кептелісте қалды!"`,
      ]);
    }
    if (q.includes('кеңес') || q.includes('не істей')) {
      return `Менің кеңесім${name}:\nКішкентайдан баста. Бүгін 1 нәрсені бітірсең — ол да жеңіс! 💪\n\nНақты не туралы кеңес керек?`;
    }
    if (q.includes('алматы') || q.includes('ауа') || q.includes('жаңбыр') || q.includes('қар')) {
      return pick([
        `Алматы — ең сүйікті қалам! 🏔️ Таудың ауасы, Медеу, Көк-Төбе...\nБүгін жылы киініп шық, кешке салқын болуы мүмкін.\n\nҚай ауданда тұрасың?`,
        `Алматыда бүгін жақсы күн болу керек! Бірақ кептеліс болады — ерте шыққан дұрыс 😉`,
      ]);
    }
    if (q.includes('баға') || q.includes('такси') || q.includes('тариф')) {
      return `Такси туралы айтсақ 🚕\nЭконом — 700₸-ден, Комфорт — 1000₸-ден, Бизнес — 1800₸-ден.\n\nҚайда барасың? Картадан таңдасаң — нақты бағасын есептеп берем.`;
    }
    if (q.includes('кімсің') || q.includes('атың кім')) {
      return `Мен — Jetkizy AI ✨ Сенің досың, көмекшің.\n\nАл сенің атың кім?`;
    }
    if (q.includes('рахмет') || q.includes('спасибо')) {
      return pick([`Оқасы жоқ${name}! 😊 Тағы бірдеңе керек пе?`, `Рахмет айтқаныңа рахмет! ✨ Жолың болсын!`]);
    }
    if (q.includes('тағы') || q.includes('басқа')) {
      if (lastTopic === 'life') return 'Өмір туралы тағы: Ең маңыздысы — өзің жақсы көретін іспен айналысу.\n\nСен қандай істі жақсы көресің?';
      return 'Жарайды, тағы айтайын! 😊\nНе туралы — өмір, сабақ, әзіл, Алматы?';
    }
    if (q.length < 6) {
      return pick([`Ммм, түсіндім 😊 Нақтырақ айтшы — не туралы сөйлесейік?`, `Иә? 😄 Жалғастыршы, тыңдап отырмын.`, `Қызық... Ал одан кейін не болды?`]);
    }
    return pick([
      `Қызық сұрақ екен${name}! 🤔\n"${qRaw}" — бұл туралы ойланып көрмеппін.\n\nНақтырақ айтшы, не білгің келеді?`,
      `Түсіндім${name}. "${qRaw}" — бұл маңызды тақырып.\nМенің ойымша, ең дұрысы — жүрекпен шешу.\n\nАл сен өзің не ойлайсың?`,
      `О, бұл туралы сөйлесейік! 😊\n"${qRaw}" — сен неге осыны сұрадың? Бір оқиға болды ма?`,
    ]);
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || isTyping) return;

    setMessages(prev => [...prev, { id: Date.now(), text: clean, isAi: false }]);
    setInput('');
    setHasNew(false);
    setIsTyping(true);

    const newHistory: { role: 'user' | 'assistant'; content: string }[] = [...history, { role: 'user', content: clean }];
    setHistory(newHistory);

    // 1-қадам: Groq-ты байқа
    const groqAnswer = await askGroq(clean, newHistory);

    let answer: string;
    if (groqAnswer) {
      answer = groqAnswer;
      setAiMode('groq');
    } else {
      // 2-қадам: Groq істемесе / лимит бітсе — жергілікті ми
      await new Promise(r => setTimeout(r, 600));
      answer = thinkLocal(clean);
      setAiMode('local');
    }

    setMessages(prev => [...prev, { id: Date.now() + 1, text: answer, isAi: true }]);
    setHistory(prev => [...prev, { role: 'assistant', content: answer }]);
    setIsTyping(false);
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => { setIsOpen(true); setHasNew(false); }}
          style={{
            position: 'fixed', bottom: 22, right: 22, zIndex: 9999,
            width: 60, height: 60, borderRadius: '50%', border: 'none', cursor: 'pointer',
            background: 'linear-gradient(135deg, #1565D8, #7C4DFF)',
            color: '#fff', fontSize: 28,
            boxShadow: '0 8px 24px rgba(21,101,216,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          ✨
          {hasNew && <span style={{ position: 'absolute', top: 2, right: 2, width: 14, height: 14, borderRadius: '50%', background: '#FF3B30', border: '2px solid #fff' }} />}
        </button>
      )}

      {isOpen && (
        <div style={{
          position: 'fixed', bottom: 22, right: 22, zIndex: 9999,
          width: 370, maxWidth: 'calc(100vw - 32px)', height: 540, maxHeight: 'calc(100vh - 44px)',
          background: '#fff', borderRadius: 22, overflow: 'hidden',
          boxShadow: '0 16px 48px rgba(0,0,0,0.22)', display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1px solid #F0F0F0' }}>
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #1565D8, #7C4DFF)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>✨</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Jetkizy AI</div>
              <div style={{ fontSize: 12, color: '#888', display: 'flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#4ADE80', display: 'inline-block' }} /> Онлайн
                {aiMode === 'local' && <span style={{ fontSize: 10, background: '#FFF3CD', color: '#856404', padding: '2px 7px', borderRadius: 20 }}>Офлайн режим</span>}
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} style={{ background: '#F5F5F5', border: 'none', color: '#555', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer', fontSize: 15 }}>✕</button>
          </div>

          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', padding: '14px 12px', background: '#fff', display: 'flex', flexDirection: 'column', gap: 9 }}>
            {messages.map(m => (
              <div key={m.id} style={{
                alignSelf: m.isAi ? 'flex-start' : 'flex-end',
                maxWidth: '85%', padding: '10px 13px', borderRadius: m.isAi ? '16px 16px 16px 4px' : '16px 16px 4px 16px',
                background: m.isAi ? '#F1F1F1' : '#1565D8', color: m.isAi ? '#222' : '#fff',
                fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-line',
              }}>
                {m.text}
              </div>
            ))}
            {isTyping && (
              <div style={{ alignSelf: 'flex-start', background: '#F1F1F1', padding: '10px 14px', borderRadius: '16px 16px 16px 4px', fontSize: 13, color: '#888' }}>
                ● ● ●
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '8px 12px' }}>
            {['😄 Маған әзіл айт', '💡 Кеңес бер', '📚 Сабақ туралы'].map(q => (
              <button key={q} onClick={() => send(q)} style={{ flexShrink: 0, padding: '7px 11px', borderRadius: 20, border: '1px solid #EDEDED', background: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{q}</button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(input); }} style={{ display: 'flex', gap: 8, padding: 12, borderTop: '1px solid #F0F0F0' }}>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Хабарлама жаз..."
              style={{ flex: 1, border: '1px solid #EDEDED', background: '#F7F8FA', borderRadius: 20, padding: '11px 14px', outline: 'none', fontSize: 13 }}
            />
            <button type="submit" disabled={isTyping} style={{ width: 40, height: 40, borderRadius: '50%', border: 'none', background: isTyping ? '#AAA' : '#1565D8', color: '#fff', fontSize: 17, cursor: 'pointer' }}>➤</button>
          </form>
        </div>
      )}
    </>
  );
}
import { validBrief } from '../briefLimit';
import { subject } from './direction';
import type { Network, Project } from './local';

export type CreatorBrief = {
  seconds?: 12|15|18;
  topic: string;
  audience: string;
  objective: 'teach' | 'document' | 'invite';
  time: 'short' | 'medium' | 'long';
  production: 'text' | 'voice' | 'footage';
  detail: string;
};

export type Direction = {
  name: string;
  rationale: string;
  ideas: [string, string, string];
  hook: string;
  scene: string;
};

const clean = (value: string, limit: number) => value.replace(/\s+/g, ' ').trim().slice(0, limit).replace(/[\uD800-\uDBFF]$/, '');

// Use a complete subject for graphic labels, keeping the original title intact.
export function shortSubject(raw: string) {
  const text = raw.trim().replace(/\s+/g,' ')
    .replace(/^(?:(?:please )?(?:make|create|film) (?:me )?)?(?:a |an )?(?:short |quick )?(?:video|reel|short|film) (?:on|about|showing) /i,'')
    .replace(/^(?:our|my|the|a|an) /i,'').replace(/\s+for (?:absolute |complete )?beginners[.!]?$/i,'')
    .replace(/[.!?]+$/,'').trim() || raw.trim();
  if(text.length<=44)return text;
  const words=text.split(' ');
  while(words.length>1 && words.join(' ').length>44)words.shift();
  return clean(words.join(' '),44);
}

// Renderable titles must fit the editor. Never cut through a word or lose the original input.
function fittingTitle(value:string, question:boolean) {
  const clause = value.split(/[,;.!?]\s+|\s+(?:and then|including|with a focus on|using)\s+/i)[0];
  const suffix = question ? '?' : '';
  const words = clause.replace(/[.?]+$/,'').split(' ');
  while (words.length && words.join(' ').length + suffix.length > 64) words.pop();
  while (words.length && /^(?:the|a|an|and|but|to|for|about|from|with|of|on|in|by|or|at|is|are|have|do)$/i.test(words[words.length-1])) words.pop();
  return words.length ? words.join(' ')+suffix : 'Choose a shorter title';
}

export function makeGuidance(brief: CreatorBrief) {
  if (!validBrief(brief.topic)) return null;
  const fullBrief = brief.topic;
  const text = fullBrief.trim().replace(/\s+/g, ' ');
  const audiencePart = text.match(/(?:,\s*|\s+)(?:aimed at|targeting|intended for|for an audience of)\s+(.+)$/i);
  const main = text.slice(0, audiencePart?.index ?? text.length)
    .replace(/^(?:please\s+)?(?:make|create|write|produce|film)\s+(?:me\s+)?(?:an?\s+)?(?:(?:engaging|quick|short|vertical|informative|educational|compelling|fun|social)\s+)*(?:video|reel|film|short)\s+(?:explaining|showing|about|on|that explains)\s+/i,'');
  const subjectText = main.replace(/^(?:explain|show me|tell me)\s+(?=(why|how|what|when|where|who|which)\b)/i,'');
  // Convert an indirect plural question into a standalone opening.
  const direct = subjectText.replace(/^(why|how) (?!do |did |does |can |will |should |would |could |are |have )((?:[a-z'-]+ ){0,4}[a-z'-]+s) (have|need|use|work|move|make|change|grow|travel|flash|turn|form)\b/i,'$1 do $2 $3');
  const ask = /^(why|how|what|where|when|who|which)\b/i.test(subjectText) || /\?$/.test(subjectText);
  const phrase = ask ? direct.replace(/[.?!]+$/,'') : subjectText;
  const title = phrase.charAt(0).toUpperCase()+phrase.slice(1)+(ask?'?':'');
  const candidate = text.length<=64 && main===text && direct===subjectText ? text : title;
  const topic = candidate.length<=64 ? candidate : fittingTitle(candidate, ask);
  const audience = clean(brief.audience, 80) || audiencePart?.[1].replace(/[.!]+$/,'') || 'curious newcomers';
  const detail = clean(brief.detail, 64);
  const family = subject(subjectText);
  const history = family === 'atlas';
  const cars = family === 'garage';
  const cafes = family === 'cup';
  const directions: [Direction, Direction, Direction] = history
    ? [
        { name: 'Hidden places', rationale: 'Start with one visible clue, then explain its context using a checked source.', ideas: ['A street detail with a story', 'A building before and now', 'A forgotten route on a map'], hook: "What clues survive from the past?", scene: 'Add a checked detail about the place.' },
        { name: 'Everyday lives', rationale: 'Make the past approachable through one person or daily routine you can document.', ideas: ['A working day from a record', 'A household object and its use', 'A local photograph examined'], hook: 'What was daily life like here?', scene: 'Add a detail from a reliable source.' },
        { name: 'Past and present', rationale: 'Compare evidence across time without assuming what has changed.', ideas: ['Compare two dated views', 'Trace a local name', 'Then and now: one landmark'], hook: 'What changed in this view?', scene: 'Describe what your sources show.' },
      ]
    : cars
      ? [
          { name: 'One detail', rationale: 'A close-up makes one feature easy to show and discuss.', ideas: ['A dashboard control explained', 'A design detail up close', 'One owner-approved maintenance check'], hook: 'Have you noticed this car detail?', scene: 'Describe the feature you can show.' },
          { name: 'The driving story', rationale: 'A personal perspective gives each episode a clear point of view.', ideas: ['Why this car caught your eye', 'A memorable journey', 'A walkaround of one car'], hook: 'What makes this car interesting to you?', scene: 'Share your own observation.' },
          { name: 'Compare thoughtfully', rationale: 'Compare visible details rather than making unsupported performance claims.', ideas: ['Compare two interiors', 'Old and new design details', 'Two ways to organise a boot'], hook: 'Which detail would you choose?', scene: 'Describe a difference you can verify.' },
        ]
      : cafes
        ? [
            { name: 'Behind the cup', rationale: 'Show one observable step and make the process approachable.', ideas: ['A drink being prepared', 'A tool behind the counter', 'A detail in the serving ritual'], hook: 'What goes into this cup?', scene: 'Describe the step you can show.' },
            { name: 'A place and its people', rationale: 'A personal view can introduce a space without assuming its reputation.', ideas: ['A favourite corner', 'A conversation with permission', 'A quiet moment at the counter'], hook: 'What makes this cafe memorable to you?', scene: 'Share your own observation.' },
            { name: 'Notice the details', rationale: 'Use a simple comparison to give viewers something specific to look for.', ideas: ['Two ways to serve coffee', 'A menu detail to explore', 'Compare two cups or tools'], hook: 'Which cafe detail catches your eye?', scene: 'Describe what you can verify.' },
          ]
        : [
            { name: 'One useful detail', rationale: 'Keep each video focused on one concrete thing a newcomer can understand.', ideas: [`A beginner question about ${topic}`, `One detail in ${topic}`, `A common step in ${topic}`], hook: `Where should you start with ${topic}?`, scene: 'Add one useful detail you can verify.' },
            { name: 'A personal perspective', rationale: 'Use your own experience to make the subject specific without making general claims.', ideas: [`Why ${topic} interests you`, `A moment involving ${topic}`, `Something you noticed about ${topic}`], hook: `What drew you to ${topic}?`, scene: 'Share your own observation.' },
            { name: 'Compare and explore', rationale: 'A side-by-side question creates a clear structure for an episode.', ideas: [`Two approaches to ${topic}`, `A before and after of ${topic}`, `One choice to explore in ${topic}`], hook: `How would you approach ${topic}?`, scene: 'Describe a difference you can show.' },
          ];
  if (cafes && detail && !/\b(cup|coffee|espresso|cappuccino|latte|tea|brew|drink|mocha)\b/i.test(detail)) {
    const baking=/\b(bake|bread|cakes?|sourdough|loaf|pastries)\b/i.test(detail);
    directions[0]={
      name: baking?'Behind the bake':'Behind the counter',
      hook: baking?'What’s baking at the café?':'What makes this café different?',
      scene:detail, rationale:'Lead with the detail you supplied and show it in context.',
      ideas:baking?['Show the bake','A detail of the finished result','What to pair with it']:['The detail up close','How it works','A visitor’s view']
    };
    directions[2]={name:'A closer look',hook:'What would you notice first?',rationale:'Invite viewers to look again at a verified detail.',scene:detail,ideas:['The setting','A small detail','The wider view']};
  }
  // A curated explanation is eligible only for a question about the purpose or origin
  // of a canal towpath. Other questions need a creator-supplied answer.
  const canal = !detail && /\b(towpaths?|canals?)\b/i.test(direct)
    && /\b(towpaths?|paths?|footpaths?)\b/i.test(direct)
    && (/^why (?:do|did|have) (?:(?:british|uk|english|welsh|scottish) )?canals? (?:have|need) (?:a )?(?:foot|tow)?paths?(?: beside them| alongside them| along the bank)?[.?!]?$/i.test(direct)
      || /^why (?:is|was) (?:it|this|the path) called a towpath\??$/i.test(direct)
      || /^what (?:is|was|were) (?:a |the |canal )*towpaths?(?: used)? for\??$/i.test(direct));
  const question = ask;
  const label = shortSubject(topic);
  if(canal){
    const hooks=[topic.endsWith('?') ? topic : 'Why do canals have towpaths?', 'How could a horse move a canal boat?', 'Why is it called a towpath?'];
    const names=['Follow the towpath','A working horse','The clue in the name'];
    directions.forEach((d,i)=>{
      d.name=names[i]; d.hook=hooks[i];
      d.rationale='Connect the path, the horse and the boat it towed.';
      d.ideas=['The path beside the canal','A horse pulling from the bank','How the towpath got its name'];
    });
  } else if(question){
    directions.forEach((d,i)=>{
      d.hook=topic;
      d.name=['Answer the question','Explain the evidence','Take a closer look'][i];
      d.rationale='Start with the actual question and use your checked answer.';
      d.ideas=['What prompted the question?', 'How can you show the answer?', 'What might a viewer ask next?'];
    });
  } else if(!family){
    const event=/\b(class|workshop|lesson|course|tour|session)\b/i.test(label);
    const proposals=event
      ? ['Your first '+label+'?', 'Inside the '+label, 'Thinking of joining the '+label+'?']
      : ['Curious about '+label+'?', 'A closer look at '+label, 'How would you approach '+label+'?'];
    directions.forEach((d,i)=>{d.hook=proposals[i].length<=64?proposals[i]:label;});
  }
  const recommended = brief.objective === 'document' ? 1 : brief.objective === 'invite' ? 2 : 0;
  const format = brief.production === 'footage'
    ? 'Vertical, three short scenes with your own footage'
    : brief.production === 'voice'
      ? 'Vertical, three text scenes with your own optional WAV recording'
      : 'Vertical, three silent text scenes';
  const plan = brief.time === 'short'
    ? 'One video a week: choose and check one detail, make three scenes, then review before posting.'
    : brief.time === 'medium'
      ? 'One video a week: research one idea, collect your material, edit three scenes, then review and post.'
      : 'Two videos a week: check two ideas, batch your material, edit each in three scenes, then review before posting.';
  return { fullBrief, topic, audience, detail, directions, recommended, format, plan, canal, question, needsAnswer: question && !canal && !detail };
}

export function guidedProject(brief: CreatorBrief, selected: number, hookEdit: string, ending = ''): Partial<Project> | null {
  const guidance = makeGuidance(brief);
  if (!guidance || !Number.isInteger(selected) || selected < 0 || selected >= guidance.directions.length) return null;
  const direction = guidance.directions[selected];
  const hook = clean(hookEdit, 64) || clean(direction.hook, 64);
  // Keep editorial instructions out of all renderable fields and post text.
  const theme = guidance.directions[0].name;
  const ideas = theme === 'Hidden places'
    ? ['Compare a landmark with an older map.', 'Look for an old trade in a street name.', 'Find a feature that survived a change of use.']
    : theme === 'One detail'
    ? ['Compare the mileage on successive MOT tests.', 'Look for a detail that dates the design.', 'Compare the same feature on both cars.']
    : theme === 'Behind the cup'
    ? ['Watch where the first drop lands.', 'Listen for the change as the milk warms.', 'Compare the swirl before and after pouring.']
    : ['Start with one small, repeatable step.', 'Think back to the first thing you noticed.', 'Try two approaches and compare the results.'];
  const workshop = /\b(class|workshop|lesson|course|tour|session)\b/i.test(guidance.topic);
  const middle = guidance.detail || (guidance.canal ? 'Horses walked along the bank, pulling cargo boats by rope.'
    : guidance.needsAnswer ? '' : workshop ? 'Before you go, check what you need to bring.' : ideas[selected]);
  const close = clean(ending, 64) || (guidance.canal
    ? ['Today you can walk the towpath where horses once worked.', 'The horse walked the towpath. The boat followed.', 'Next time you walk one, picture the rope to the boat.'][selected]
    : guidance.question ? 'What would you like to know next?'
    : workshop ? (guidance.detail ? 'What would you like to try in your first session?' : 'What would you ask the teacher?')
    : theme === 'Hidden places' ? 'Which local clue would you trace next?'
    : theme === 'One detail' ? 'What would you check before travelling?'
        : theme === 'Behind the bake' ? 'What would you pair it with?'
    : theme === 'Behind the counter' ? 'What would you like to see next?'
    : theme === 'Behind the cup' ? 'How do you like yours?'
    : ['What would you try first?', 'What did you notice?', 'Which would you choose?'][selected]);
  const context = guidance.topic + ' · ' + direction.name;
  const notes: Record<Network, string> = {
    YouTube: [context, hook, middle, close].join('\n'),
    Instagram: [hook, middle, close, context].join('\n\n'),
    Facebook: [context, hook, middle + ' ' + close].join('\n\n'),
    TikTok: [hook, context, middle, close].join('\n'),
  };
  return {
    start: 0, end: brief.seconds ?? (guidance.canal ? 18 : 12),
    title: guidance.topic,
    idea: guidance.canal ? 'Canal towpath' : shortSubject(guidance.topic),
    kind: 'Tutorial',
    style: 'Explainer',
    ratio: 'Vertical',
    words: [hook, middle, close],
    notes,
  };
}

// The topics a post on the wall can have. Kept apart from the posts themselves, so a page that only
// lists topics (the footer) does not carry every post with it.
export const TOPICS=['launch','ui-ux','update','funding','milestone','hiring','brand','event','partnership'] as const;
export type Topic=typeof TOPICS[number];
export const TOPIC_NAMES:Record<Topic,string>={launch:'Launches','ui-ux':'UI & UX',update:'Updates',funding:'Funding',milestone:'Milestones',hiring:'Hiring',brand:'Branding',event:'Events',partnership:'Partnerships'};
export const topicPath=(t:Topic)=>'/inspiration/'+t;
/** The topic as it reads before "post": "funding posts", "product update posts". */
export const TOPIC_KIND:Record<Topic,string>={launch:'launch','ui-ux':'UI and UX',update:'product update',funding:'funding',milestone:'milestone',hiring:'hiring',brand:'branding',event:'event',partnership:'partnership'};

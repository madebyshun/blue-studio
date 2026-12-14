import {z} from 'zod';

/**
 * Short guides an assistant reads before it writes a prompt. A model follows a specific, well-ordered prompt
 * far better than a vague one, and each kind of job wants different words. These are Blew's own notes from
 * measured runs, not a model maker's documentation.
 */
export const guideInput=z.strictObject({topic:z.enum(['image','edit','video','upscale','cutout','post']).default('image').describe('What you are about to make')});
type Guide={tool:string;costs:string;order:string[];write_it_like:string[];avoid:string[];example:Record<string,unknown>;then:string};

export const GUIDES:Record<z.output<typeof guideInput>['topic'],Guide>={
  image:{
    tool:'create_image',costs:'Credits. The quote shows the price and the model. Ask find_models with task image and runs_here for the choices.',
    order:['Subject: what the picture is of, in one clause.','Setting: where it is, and what is around it.','Light and time of day.','Framing: wide, close, from above, from behind.','Mood, in two or three plain words.'],
    write_it_like:['One clear subject and a lot of room around it reads better than a crowded scene.','Name the light: soft morning light, hard side light, blue hour, golden hour.','End with the kind of picture: wide photograph, editorial photograph, product shot.','For a banner or a hero, ask for the wide or cinema format and leave empty space on one side for the headline.','Pick format for where the picture goes: portrait (4:5) for a social feed, story (9:16) for full-screen phones, photo (3:2) or poster (2:3) for a photograph, print (3:4) for paper, square when unsure.','To adjust a picture the user likes, keep its seed and change one phrase. Use avoid for what must not appear.'],
    avoid:['Words to print in the picture. Pictures come without text; add words with create_post.','Lists of style tags such as “8k, ultra detailed, masterpiece”. They add noise.','Brand names, logos and living artists’ names.','Asking for four pictures to choose from before the user has seen one price.'],
    example:{prompt:'A lone person seen from behind standing in tall green grass on a hilltop, looking up at an enormous deep blue sky with drifting white clouds, soft morning light, wide photograph, quiet and hopeful',format:'wide',count:1},
    then:'Show the price and ask. After the user agrees call approve_quote, then check_creation.'},
  edit:{
    tool:'edit_image',costs:'Credits. One edited picture a call; the original is kept.',
    order:['The one thing to change.','What it should become.','Anything that must stay exactly as it is, if it is at risk.'],
    write_it_like:['One change a call. Two changes are two calls, each on the result of the one before.','Say the new state, not the old one: “make the sky a pink sunset”, not “the sky is too plain”.','Blew already tells the model to keep everything else; you do not need to repeat it.'],
    avoid:['Several changes in one sentence. The model does one well and guesses at the rest.','Asking for a different picture. That is create_image.','Adding lettering or a logo. Use create_post with image_id for words.'],
    example:{image_id:'<id from list_creations>',change:'Change the time of day to golden hour, with a warm pink and orange sky.'},
    then:'Show the price and ask. The result is a new file; pass its id to the next edit.'},
  video:{
    tool:'create_video',costs:'Credits, and far more than a picture: check the quote before you promise one. A clip is five seconds, without sound.',
    order:['One camera move, named the way a film crew would.','What moves in the scene: wind, water, clouds, cloth, hair.','The light, and how it changes if it does.','The look: shallow depth of field, anamorphic, handheld, time-lapse.'],
    write_it_like:['The picture is only the first frame, so the camera can travel: crane up and reveal, slow orbit, low tracking shot forward, dolly back, tilt up to the sky.','Give the move a start and an end: “starts low in the grass, rises over the shoulder, ends on the valley”.','Pick a still with depth: a foreground, a subject and a far background. A flat picture gives a flat clip.','Make the still first with create_image and show it. Animate only after the user likes it.'],
    avoid:['“Slow zoom” or “subtle movement” alone. The clip comes out almost still.','More than one camera move. The model blends them into a wobble.','New objects, people or text that are not in the still.','Starting a second clip because the first is slow. check_creation is the way to wait.'],
    example:{image_id:'<id of a wide picture with depth>',motion:'Crane shot. The camera starts low in the tall grass behind the figure and rises smoothly over their shoulder to reveal the valley and the sky. Wind sweeps the hillside in waves, clouds drift fast. Warm sun flares across the lens. Shallow depth of field, film look.'},
    then:'Show the price and ask. Video takes a few minutes; keep calling check_creation with the same id.'},
  upscale:{
    tool:'upscale_image',costs:'Credits. Four times costs more than two times.',
    order:['The picture.','2 or 4.'],
    write_it_like:['Use it last, on the picture the user has chosen, not on every draft.','Two times is enough for a web hero. Four times is for print or a large crop.'],
    avoid:['Enlarging a picture that is already large: the limit is about 16 million pixels after enlarging.','Expecting new detail to be invented. It sharpens and enlarges what is there.'],
    example:{image_id:'<id from list_creations>',scale:2},
    then:'Show the price and ask. The result is a new, larger file.'},
  cutout:{
    tool:'remove_background',costs:'Credits. One price a picture.',
    order:['The picture.'],
    write_it_like:['Works best when the subject is clear of the edges and differs from what is behind it.','The result is a PNG with a see-through background, ready to place on a color or in a layout.'],
    avoid:['Pictures where the “subject” is the whole scene, such as a landscape.','Using it to erase one object. That is edit_image.'],
    example:{image_id:'<id from list_creations>'},
    then:'Show the price and ask. The original is kept.'},
  post:{
    tool:'create_post',costs:'Free. Drawn by Blew, with the words exactly as given.',
    order:['The news in the user’s own words and numbers.','A layout: call find_references first and take a start from a real post.','The brand: name, color and style, from save_brand or a brand kit.'],
    write_it_like:['One idea a post. The headline is short enough to read in a feed.','Use only facts and numbers the user gave you.','Pass image_id to put a picture the account already has behind or beside the words.'],
    avoid:['Invented numbers, quotes or customer names.','Copying the wording or artwork of a reference. Borrow the structure.'],
    example:{note:'Call find_references with a query such as “funding”, then pass one result’s start to create_post.'},
    then:'Show the three sizes. revise_post changes words or layout without starting over.'}
};
export const guideFor=(input:z.output<typeof guideInput>)=>({topic:input.topic,...GUIDES[input.topic],other_topics:Object.keys(GUIDES).filter(t=>t!==input.topic)});

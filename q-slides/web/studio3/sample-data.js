/* Fixed activity examples shared by the PowerPoint pane and the public tour. */
(() => {
'use strict';
const audienceExamples = {
  general: {
    flashcards: {title: 'Finding your way', items: [
      {term: 'Landmark', definition: 'A recognisable feature that helps you find your way.', clue: 'What do we call a familiar building used to give directions?'},
      {term: 'Map key', definition: 'The guide to the symbols on a map.', clue: 'Where can you check what a dotted line means?'}
    ]},
    quiz: {title: 'Plan a community walk', items: [
      {question: 'Which meeting instruction helps someone joining for the first time?', options: 'Near the park\n*At the east gate beside the clock tower at 10 am\nAt the usual spot', explanation: 'A specific entrance, landmark and time make the meeting point easier to find.'},
      {question: 'A path is closed. Where would you first check for a diversion?', options: '*The posted route notice\nAn old photograph\nThe map scale', explanation: 'The current notice gives information about this closure.'}
    ]},
    bingo: {title: 'Map symbols bingo', items: [
      {term: 'Bridge', clue: 'A crossing that takes a path over water.'}, {term: 'Scale', clue: 'Use this to convert map distance to ground distance.'},
      {term: 'Key', clue: 'Look here to interpret a symbol.'}, {term: 'Contour', clue: 'A line joining points of equal height.'}
    ]},
    sort: {title: 'Before and after the walk', settings: {question: 'When would you do each task?'}, items: [
      {card: 'Choose a meeting point', group: 'Before'}, {card: 'Check the start time', group: 'Before'},
      {card: 'Share photos from the walk', group: 'After'}, {card: 'Report the distance completed', group: 'After'}
    ]}
  },
  business: {
    flashcards: {title: 'Meeting handover', items: [
      {term: 'Who owns the next action?', definition: 'The person who agreed to deliver it by the deadline.', clue: 'Think about the handover.'},
      {term: 'What makes a deadline clear?', definition: 'A date and, when needed, a time that everyone agrees on.'}
    ], settings: {start: 'term'}},
    quiz: {title: 'Close a project meeting', items: [
      {question: 'Which handover gives the next person enough information to act?', options: 'Follow up soon\n*Sam will send the revised quote to the client by Friday\nDiscuss this again', explanation: 'It identifies the owner, deliverable and deadline.'},
      {question: 'A deadline is at risk. What should the owner communicate first?', options: '*The risk, its impact and the decision needed\nOnly the original deadline\nA new date without context', explanation: 'That information gives the team a chance to adjust its plan.'}
    ]},
    bingo: {title: 'Project handover bingo', items: [
      {term: 'Owner', clue: 'The person accountable for an action.'}, {term: 'Deadline', clue: 'The latest agreed time for delivery.'},
      {term: 'Dependency', clue: 'Something else that must happen before work can proceed.'}, {term: 'Milestone', clue: 'A significant checkpoint in a project.'}
    ]},
    sort: {title: 'Facts and next actions', settings: {question: 'Separate the status update from the work still to do.'}, items: [
      {card: 'The pilot ended on Monday', group: 'Status'}, {card: 'The client approved the design', group: 'Status'},
      {card: 'Send the revised quote', group: 'Action'}, {card: 'Book the handover meeting', group: 'Action'}
    ]}
  }
};
// Each example can be loaded as a draft, exported and edited with the same tool.
function sample(title, settings, items = []) { return {title, settings, items}; }
function names(values) { return values.map(name => ({name})); }
function choices(values) { return values.map(option => ({option})); }
function schedulePins(title, alt, first, second) {
  return {...sample(title, {alt}, [
    {label: first[0], question: first[1], answer: first[2], x:'24', y:'52'},
    {label: second[0], question: second[1], answer: second[2], x:'76', y:'52'}
  ]), diagram:'board', artwork:'session-route.svg'};
}
Object.assign(audienceExamples.general, {
  board: sample('Plan the neighbourhood walk', {question:'What would make this walk welcoming?', columns:'Route, Welcome'}, [
    {column:'Route', text:'Mark a shorter loop for anyone who wants it.'}, {column:'Welcome', text:'Meet newcomers by the main gate.'}]),
  hands: sample('Choose the next group outing', {question:'Which outing should we organise next?'}, choices(['Park walk','Museum visit','Community picnic'])),
  qr: sample('Explore the route', {url:'https://www.openstreetmap.org/', heading:'Open the map', instruction:'Find a landmark you would use as a meeting point.'}),
  flipbook: sample('Guide a first-time visitor', {}, [
    {title:'Agree a starting point', text:'The park has three gates. Your group will meet beside the clock at the east gate.', question:'Which detail distinguishes this entrance?', answer:'The clock at the east gate.'},
    {title:'Leave a clear return route', text:'At the bridge, point back towards the clock.', question:'Why look back here?', answer:'The junction looks different in the other direction.'}]),
  hotspots: schedulePins('Trace the event route','Two connected stops, Start on the left and Finish on the right.', ['Start','What should the host confirm here?','Check everyone knows the end point and the route.'], ['Finish','What can the host check before people leave?','Check everyone has arrived and knows the return route.']),
  detective: sample('Did the new sign help?', {}, [{title:'Count the visitors', evidence:'Illustrative counts: 30 visitors arrived on Friday and 48 on Saturday after a sign went up.', question:'What else might explain the increase?', answer:'Saturday may usually be busier. Compare similar days with and without the sign.'}]),
  timer: sample('One-minute introductions', {minutes:1, seconds:0, prompt:'Share your name and one place you like to visit.', done:'Invite the next person to speak.'}),
  flow: sample('Plan the next outing', {}, [{name:'Suggest',minutes:'1',instruction:'Think of one accessible destination.'},{name:'Compare',minutes:'2',instruction:'Discuss travel time and cost.'},{name:'Choose',minutes:'1',instruction:'Agree on a destination and a meeting point.'}]),
  score: sample('Community quiz night', {}, names(['River','Hill','Meadow'])),
  picker: sample('Choose the next table', {group:2}, names(['Maple','Ash','Elm','Oak','Birch','Willow']))
});
Object.assign(audienceExamples.business, {
  board: sample('Improve the client handover', {question:'What should the next team know?', columns:'Keep, Change'}, [{text:'Keep the named owner in every handover.',column:'Keep'},{text:'Add a date for the next decision.',column:'Change'}]),
  hands: sample('Choose a pilot priority', {question:'Which measure should we look at first?'}, choices(['Response time','Resolution rate','Customer feedback'])),
  qr: sample('Compare project vocabulary', {url:'https://scrumguides.org/', heading:'Open the Scrum Guide', instruction:'Find one term your team uses differently.'}),
  flipbook: sample('Hand over an action', {}, [{title:'Name the owner',text:'Lee will send the quote to the client.',question:'Who is accountable for sending it?',answer:'Lee.'},{title:'Agree a deadline',text:'The client needs a decision on Friday morning.',question:'What should the handover clarify?',answer:'Agree when the quote must arrive and who will confirm receipt.'}]),
  hotspots: schedulePins('Trace a service request','Two connected workflow stops, Start and Finish.', ['Intake','What information do you need to start?','Record the request and agree who owns it.'], ['Close','What evidence lets the team close this request?','The requester confirms that the agreed outcome was delivered.']),
  detective: sample('Interpret the pilot results', {}, [{title:'A faster response',evidence:'Illustrative pilot: median response time fell from 40 to 25 minutes. A second agent joined during the pilot.',question:'Can we attribute the change to the new workflow alone?',answer:'Staffing changed too. Compare periods with similar staffing and request volume.'}]),
  timer: sample('Decision briefing', {minutes:2,seconds:0,prompt:'Summarise the decision, its owner and the deadline.',done:'Invite one clarifying question.'}),
  flow: sample('Run a project retrospective', {}, [{name:'Observe',minutes:'2',instruction:'Write one event from the last delivery.'},{name:'Discuss',minutes:'3',instruction:'Compare causes and effects.'},{name:'Commit',minutes:'1',instruction:'Choose one change and name its owner.'}]),
  score: sample('Product knowledge challenge', {}, names(['Operations','Design','Support'])),
  picker: sample('Pick a review perspective', {group:2}, names(['Customer','Delivery','Support','Finance','Design','Operations']))
});
audienceExamples.education = {
  timer: sample('Silent recall', {minutes:1,seconds:0,prompt:'Write down two ideas from the last session.',done:'Compare one idea with a partner.'}),
  qr: sample('Find an open course', {url:'https://www.open.edu/openlearn/',heading:'Explore OpenLearn',instruction:'Find a course you could recommend to a study partner.'}),
  board: sample('Reflect after the lesson',{question:'What do you understand and what would you revisit?',columns:'Takeaway, Question'},[{column:'Takeaway',text:'Testing myself shows which terms I still confuse.'},{column:'Question',text:'When should I revisit a missed question?'}])
};
globalThis.Studio3Examples = Object.freeze({audienceExamples, choices, sample});
})();

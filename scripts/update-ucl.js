const fs = require("fs");
const CLUB_MAP = require("../data/clubMap");

async function run() {

 console.log("Starting UCL updater...");

 const headers = {
  "X-Auth-Token": process.env.API_KEY
 };

 // STANDINGS

 const standingsResponse = await fetch(
  "https://api.football-data.org/v4/competitions/CL/standings",
  { headers }
 );

 if (!standingsResponse.ok) {
  throw new Error(
   `Standings API returned ${standingsResponse.status}`
  );
 }

 const standingsData =
  await standingsResponse.json();

 // UPCOMING MATCHES

 const upcomingResponse = await fetch(
  "https://api.football-data.org/v4/competitions/CL/matches?status=SCHEDULED",
  { headers }
 );

 if (!upcomingResponse.ok) {
  throw new Error(
   `Upcoming API returned ${upcomingResponse.status}`
  );
 }

 const upcomingData =
  await upcomingResponse.json();

 // FINISHED MATCHES

 const finishedResponse = await fetch(
  "https://api.football-data.org/v4/competitions/CL/matches?status=FINISHED",
  { headers }
 );

 if (!finishedResponse.ok) {
  throw new Error(
   `Finished API returned ${finishedResponse.status}`
  );
 }

 const finishedData =
  await finishedResponse.json();

 const season =
  standingsData.season.startDate.slice(0, 4) +
  "/" +
  standingsData.season.endDate.slice(2, 4);

 const standings =
  standingsData.standings.find(
   x => x.type === "TOTAL"
  );

 if (!standings) {
  throw new Error(
   "TOTAL standings not found"
  );
 }

 // NEXT OPPONENT

 const nextOpponentMap = {};

 upcomingData.matches
 .sort((a,b) =>
  new Date(a.utcDate) -
  new Date(b.utcDate)
 )
 .forEach(match => {

  const home =
   CLUB_MAP[match.homeTeam.name] ||
   match.homeTeam.name;

  const away =
   CLUB_MAP[match.awayTeam.name] ||
   match.awayTeam.name;

  if(!nextOpponentMap[home]){
   nextOpponentMap[home] = away;
  }

  if(!nextOpponentMap[away]){
   nextOpponentMap[away] = home;
  }

 });

// FORM (last 5 matches)

const formMap = {};

finishedData.matches
.sort((a,b) =>
 new Date(b.utcDate) -
 new Date(a.utcDate)
)
.forEach(match => {

 const home =
  CLUB_MAP[match.homeTeam.name] ||
  match.homeTeam.name;

 const away =
  CLUB_MAP[match.awayTeam.name] ||
  match.awayTeam.name;

 const homeGoals =
  match.score.fullTime.home;

 const awayGoals =
  match.score.fullTime.away;

 let homeResult = "D";
 let awayResult = "D";

 if(homeGoals > awayGoals){

  homeResult = "W";
  awayResult = "L";

 }else if(homeGoals < awayGoals){

  homeResult = "L";
  awayResult = "W";

 }

 if(!formMap[home]){
  formMap[home] = [];
 }

 if(!formMap[away]){
  formMap[away] = [];
 }

 if(formMap[home].length < 5){

  formMap[home].push({
   result: homeResult,
   opponent: away,
   score: `${homeGoals}:${awayGoals}`
  });

 }

 if(formMap[away].length < 5){

  formMap[away].push({
   result: awayResult,
   opponent: home,
   score: `${awayGoals}:${homeGoals}`
  });

 }

});

 const currentRows =
 standings.table.map(team => {

  const apiName =
   team.team.name;

  if (!CLUB_MAP[apiName]) {

   console.log(
    "UNKNOWN CLUB: " +
    apiName
   );

  }

  const club =
   CLUB_MAP[apiName] ||
   apiName;

  return {

   season,

   position:
    String(team.position),

   club,

   matches:
    String(team.playedGames),

   wins:
    String(team.won),

   draws:
    String(team.draw),

   losses:
    String(team.lost),

   goals:
    `${team.goalsFor}:${team.goalsAgainst}`,

   difference:
    String(team.goalDifference),

   points:
    String(team.points),

   form:
    formMap[club] || [],

   nextOpponent:
    nextOpponentMap[club] || ""

  };

 });

 let existing = [];

 try {

  existing = JSON.parse(
   fs.readFileSync(
    "data/tableucl.json",
    "utf8"
   )
  );

 } catch {

  existing = [];

 }

 const historical =
  existing.filter(
   row => row.season !== season
  );

 const finalData =
  historical.concat(currentRows);

 fs.writeFileSync(
  "data/tableucl.json",
  JSON.stringify(
   finalData,
   null,
   2
  )
 );

 console.log(
  `UCL table updated for ${season}`
 );

}

run().catch(err => {

 console.error(err);

 process.exit(1);

});

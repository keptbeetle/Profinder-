import directory from '../data/faculty.json' with { type: 'json' }

export const { departments, source } = directory

// Timetable codes are kept separate so a faculty directory refresh preserves them.
const codes = {
  ACP: 'avinash-chandra-pandey', AG: 'atul-gupta', AO: 'aparajita-ojha', AP: 'akshay-pandey',
  AS: 'ayan-seal', ASP: 'ashish-singh-parihar', DS: 'durgesh-singh', MSg: 'munesh-singh',
  NA: 'nitish-andola', ND: 'neelam-dayal', PK: 'pritee-khanna', RKR: 'ranjeet-kumar-ranjan',
  RKS: 'rakesh-kumar-samodiya', ShM: 'shivansh-mishra', SKM: 'sraban-kumar-mohanty',
  AB: 'amrita-bhattacharjee', PM: 'prabir-mukhopadhyay', SP: 'dr-sangeeta-pandit', TSg: 'tripti-singh',
  AK: 'anil-kumar', AV: 'amit-vishwakarma', DKV: 'dinesh-kumar-v', DPS: 'dip-prakash-samajdar',
  KD: 'koushik-dutta', MDB: 'matadeen-bansal', PKP: 'prabin-kumar-padhy', PNK: 'p-n-kondekar',
  PR: 'pushpa-raikwal', PS: 'pankaj-sharma', SKJ: 'sachin-kumar-jain', SKT: 'satish-kumar-tiwari',
  SNS: 'sanjeev-narayan-sharma', TK: 'trivesh-kumar', JAMF: 'j-al-muzzamil-fareen', MA: 'mamta-anand',
  AM: 'amarnath-m', ARR: 'avinash-ravi-raja', CD: 'h-chelladurai', HSN: 'himansu-sekhar-nanda',
  KP: 'ponappa-k', MKT: 'manish-kumar-thakur', MS: 'manu-srivastava', MZA: 'm-zahid-ansari',
  PKJ: 'prashant-k-jain', PSK: 'parikshit-kundu', PT: 'puneet-tandon', RP: 'rabindra-prasad',
  SA: 'dr-sunil-agrawal', SDP: 'shivdayal-patel', SGM: 'gowthaman-s', SK: 'sachin-kumar',
  SKC: 'syam-kumar-chokka', SM: 'sujoy-mukherjee', TC: 'tushar-choudhary', TS: 'tanuja-sheorey',
  VKG: 'vijay-kumar-gupta', ACM: 'amaresh-chandra-mishra', AKK: 'asish-k-kundu',
  BG: 'bhupendra-gupta', DM: 'deepmala', LKB: 'lokendra-kumar-balyan', MKP: 'manoj-kumar-panda',
  MKR: 'mukesh-kumar-roy', NKJ: 'neeraj-k-jaiswal', NKM: 'nihar-kumar-mahato',
  NRJ: 'nihar-ranjan-jena', SSL: 'subir-lamba', YSK: 'yashpal-singh-katharria',
}
const byId = new Map(Object.entries(codes).map(([code, id]) => [id, code]))
const timetablePortraits = {
  ACP: 'https://cse.iiitdmj.ac.in/assets/img/Webteam/acp.jpg',
  MSg: 'https://www.iiitdmj.ac.in/asia-connect.iiitdmj.ac.in/img/Iot_Expert/Dr_munesh_singh.jpg',
  ND: 'https://asia-connect.iiitdmj.ac.in/img/our-team/Neelam%20D.jpg',
  RKS: 'https://www.wadla.in/assets/Dr.%20Rakesh%20Kumar%20Sanodiya-DdXW6yC6.jpg',
  PNK: 'https://ece.iiitdmj.ac.in/img/pnkondekar.jpg',
  PS: 'https://ece.iiitdmj.ac.in/img/Pankaj%20Photo.jpg',
  PSK: 'https://home.iitk.ac.in/~ashoke/img/former-members/parikshit.jpg',
}
const additional = [
  ['ACP', 'Avinash Chandra Pandey', 'cse'], ['MSg', 'Munesh Singh', 'cse'],
  ['ND', 'Neelam Dayal', 'cse'], ['RKS', 'Rakesh Kumar Sanodiya', 'cse'],
  ['PNK', 'P. N. Kondekar', 'ece'], ['PS', 'Pankaj Sharma', 'ece'], ['PSK', 'Parikshit Kundu', 'me'],
].filter(([code]) => !directory.faculty.some(p => p.id === codes[code]))
  .map(([code, name, branch]) => {
    const imageSource = timetablePortraits[code] ?? null
    return {
      id: codes[code], name, departments: [branch], sheetOnly: true,
      department: departments.find(d => d.id === branch).name,
      imageSource,
      image: imageSource ? `/faculty/${codes[code]}.webp` : null,
    }
  })
export const faculty = [...directory.faculty, ...additional].map(person => ({
  ...person, code: byId.get(person.id),
  // The two copies of row 50 show different last letters.
  aliases: person.id === 'gowthaman-s' ? ['SGD'] : [],
}))

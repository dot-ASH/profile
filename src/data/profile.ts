import {
  faDiscord,
  faGithub,
  faInstagram,
  faLinkedinIn,
  faRedditAlien,
} from '@fortawesome/free-brands-svg-icons';
import { faEnvelope } from '@fortawesome/free-solid-svg-icons';
import type { IconDefinition } from '@fortawesome/fontawesome-common-types';

export const person = {
  name: 'Sakir Ashker',
  role: 'Software Engineer',
  company: 'Offshore IT LTD',
  location: 'Dhaka, BD',
  locationLong: 'Dhaka, Bangladesh',
  tagline: 'Till The Retrograde is Done',
};

export const infoLine = `${person.role} @ ${person.company}`;

const ringSeparator = '\u00A0\u00A0✦\u00A0\u00A0';

export const ringText = [person.name, person.role, person.locationLong, ''].join(ringSeparator).toUpperCase();

export const portfolio = {
  label: 'sakirashker.com',
  url: 'https://sakirashker.com',
};

export const music = {
  title: 'I Follow You!',
  artist: "Melody's Echo Chamber",
  audioPath: '/audio/i-follow-you.mp3',
  trackUrl: 'https://open.spotify.com/track/3EEzQDCP8jRl2pEt9eDKMO',
  playlistName: 'Crystallized',
  playlistUrl: 'https://open.spotify.com/playlist/5HY0gEw19HMzwsbCvwQxKi',
};

export interface ProfileLink {
  id: string;
  name: string;
  handle: string;
  url: string;
  icon: IconDefinition;
}

export const links: ProfileLink[] = [
  { id: 'linkedin', name: 'LinkedIn', handle: 'in/nafees-ashker-sakir', url: 'https://www.linkedin.com/in/nafees-ashker-sakir', icon: faLinkedinIn },
  { id: 'github', name: 'GitHub', handle: '@dot-ASH', url: 'https://github.com/dot-ASH', icon: faGithub },
  { id: 'email', name: 'Email', handle: 'me@sakirashker.com', url: 'mailto:me@sakirashker.com', icon: faEnvelope },
  { id: 'instagram', name: 'Instagram', handle: '@sakirashker', url: 'https://instagram.com/sakirashker', icon: faInstagram },
  { id: 'discord', name: 'Discord', handle: 'sakirashker', url: 'https://discord.com/users/738030761269133343', icon: faDiscord },
  { id: 'reddit', name: 'Reddit', handle: 'u/dot_ASH', url: 'https://reddit.com/user/dot_ASH/', icon: faRedditAlien },
];

export const linksShownInButton = links.slice(0, 3);
export const linksHiddenCount = links.length - linksShownInButton.length;

export const siteTitle = `${person.name} — ${person.role}`;
export const siteDescription = `${person.name}, ${person.role} at ${person.company} in ${person.locationLong}. ${person.tagline}.`;

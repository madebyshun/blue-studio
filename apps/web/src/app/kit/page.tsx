import type {Metadata} from 'next';
import {earlyAccess,trialCredits} from '../../../../../packages/platform/accounts';
import Kit from './Kit';
export const metadata:Metadata={
  title:'Brand kit — a logo, profile picture and X cover — Blew',
  description:'Type your name and get a logo, a profile picture and an X cover, drawn by Blew and free to save.'
};
// The last line of the page depends on server settings, which are read when the page is asked for, not when the site is built.
export const dynamic='force-dynamic';
export default function Page(){return <Kit early={earlyAccess()} trial={trialCredits()}/>;}

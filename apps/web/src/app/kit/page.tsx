import type {Metadata} from 'next';
import Kit from './Kit';
export const metadata:Metadata={
  title:'Brand kit — a logo, profile picture and X cover — Blew',
  description:'Type your name and get a logo, a profile picture and an X cover, drawn by Blew and free to save.'
};
export default function Page(){return <Kit/>;}

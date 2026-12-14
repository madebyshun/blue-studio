import type {Metadata} from 'next';
import CreativeKit from '../../components/CreativeKit';

export const metadata:Metadata={
  robots:{index:false,follow:false},
  title:'Blue Creative Kit — Free Browser Tools for Designers & Founders',
  description:'100% client-side creative toolbox: Taste Prompt Builder, Color Palette Extractor, Image Compressor & Ratio Cropper, OG/X Banner Maker, and Video First/Last Frame Extractor. Zero login, zero uploads, zero ads.'
};

export default function ToolsPage(){
  return <CreativeKit/>;
}

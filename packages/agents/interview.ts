import {identity} from './identity';
import {z} from 'zod';
import {createHash} from 'node:crypto';
import {renderProofs} from './proof';

const questions=[
 ['business','Bạn bán gì hoặc giúp khách giải quyết việc gì?','What do you sell or help people do?'],
 ['name','Bạn gọi thương hiệu này là gì? Chưa có tên cũng được.','What do you call the business? A working name is fine.'],
 ['customer','Kể về một người bạn muốn phục vụ. Khi nào họ tìm đến bạn?','Tell me about one customer. When would they come to you?'],
 ['difference','Khách có lý do gì để chọn bạn hoặc quay lại? Một ví dụ thực tế là đủ.','What brings someone back to you? One real example is enough.'],
 ['personality','Nếu thương hiệu là người đón khách, họ sẽ nói chuyện thế nào?','If your brand greeted a customer, how would it speak?'],
 ['use','Khách sẽ thấy tên bạn đầu tiên ở đâu, ví dụ trên biển hiệu, hộp hàng hay điện thoại?','Where will people first see your name, on a sign, package or phone?'],
 ['constraints','Có điều gì cần giữ lại hoặc muốn tránh không?','Anything we must keep or avoid?']
] as const;
const entry=z.string().trim().min(1).max(180);
export const intake=z.strictObject({
 language:z.enum(['vi','en']).default('vi'),
 answers:z.strictObject({business:entry,name:entry.max(48),customer:entry,difference:entry,personality:entry,use:entry,constraints:entry,
 vision:entry,mission:entry,slogan:entry,products:entry,competitors:entry,keywords:entry}).partial().default({}),
 confirm:z.string().optional(),choice:z.enum(['A','B','C']).optional()
});
type State=z.output<typeof intake>;
const text=(obj:unknown)=>({type:'text',text:JSON.stringify(obj)});
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const unknown=(s?:string)=>!s||/^(chưa biết|chưa có|bỏ qua|skip|unknown|not sure|không biết|idk)$/iu.test(s);
export async function interview({answers:a,language,confirm,choice}:State){
 const vi=language==='vi';
 const next=questions.find(([k])=>!(k in a));
 const resume={name:'run_agency',arguments:{intake:{language,answers:a}}};
 if(next)return {content:[text({stage:'interview',field:next[0],question:next[vi?1:2],resume,
 instruction:'Ask only this question in the user language. Merge all volunteered answers into resume.arguments.intake.answers. Use skip for unknowns. Never request a reference or design vocabulary.'})]};
 const revision=createHash('sha256').update(JSON.stringify([language,a])).digest('hex').slice(0,20);
 const summary=questions.map(([key],i)=>({label:(vi?['Hoạt động','Tên','Khách hàng','Lý do lựa chọn','Cách giao tiếp','Ứng dụng','Giới hạn']:['Business','Name','Customer','Reason to choose','Voice','First use','Constraints'])[i],value:unknown(a[key])?null:a[key]}));
 const missing=Object.keys(a).filter(k=>unknown(a[k as keyof typeof a]));
 const confirmed={...resume,arguments:{intake:{language,answers:a,confirm:revision}}};
 if(confirm!==revision)return {content:[text({stage:'confirm',summary,missing,answers:a,
 question:vi?'Mình hiểu đúng chưa? Bạn có thể sửa bất kỳ ý nào trước khi xem bản phác thảo.':'Does this sound right? You can correct anything before seeing sketches.',
 instruction:'Summarize in plain language, including optional supplied facts. Leave unknowns open. Only use afterConfirmation after the user confirms this summary. For changes use resume.',resume,afterConfirmation:confirmed})]};
 const name=unknown(a.name)?(vi?'Tên tạm':'Working name'):a.name!;
 const boards=identity(a,name,vi).filter(b=>!choice||b.id===choice);
 if(!boards.length)return {content:[text({stage:'confirm',summary,missing,answers:a,question:vi?'Hãy làm rõ các màu cần tránh.':'Please clarify color exclusions.',resume,afterConfirmation:confirmed})]};
 return {content:[text({stage:choice?'selected':'compare',summary,missing,boards:boards.map(({svg,board,...details})=>choice?{...details,svg}:details),
 firstUse:a.use,check:a.constraints,scope:'Vector identity studies with illustrative applications. Verify constraints, fonts and fit manually. No original logo or finished identity.',
 question:vi?'Bạn muốn khách có cảm giác nào khi nhìn thấy tên mình? Có điều gì khiến bạn thấy chưa giống mình?':'Which feels closest to how you want customers to feel? What feels off?',
 instruction:'Explain the tradeoffs for this customer and first use. Flag conflicts with constraints. Use choice A, B or C on the confirmed intake to retrieve editable SVG.',resume:confirmed}),
 ...await renderProofs(boards.map(b=>b.board))]};
}

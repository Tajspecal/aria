const W=816,H=627,CUR=2,ADDED_LESSONS=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20],$=id=>document.getElementById(id);

// ---------- ДАННЫЕ ----------
const MODS=[
 ['Первые шаги и знакомство','Звуки, местоимения и вопросы','Приветствия и базовая коммуникация'],
 ['Семья, дом и числа','Семья, дом и падежи','Повседневная жизнь'],
 ['Еда, природа и окружающий мир','Еда, время и прилагательные','Глагол «быть» и описания'],
 ['Движение и настоящее время','Действия, общение и модальность','Настоящее время и повседневные действия'],
 ['Прошедшее время и связная речь','Прошедшее время, чувства и союзы','Итоговое повторение']
];

const L=[
 [215, 444, "Приветствия и базовые слова + Особенности звуков и чтения"],
 [233, 583, "Знакомство и люди + Личные местоимения"],
 [321, 546, "Предметы вокруг + Указательные местоимения"],
 [395, 531, "Вопросы при встрече + Вопросительные слова и порядок слов"],
 [321, 483, "Практикум Модуля 1"],
 [288, 431, "Моя семья + Притяжательные местоимения"],
 [390, 384, "Родной дом + Единственное и множественное число"],
 [444, 411, "Числа от 1 до 10 + Счёт и составные числительные"],
 [566, 379, "Родственные связи и общение + Косвенный падеж местоимений"],
 [550, 431, "Практикум Модуля 2"],
 [608, 302, "Еда и напитки + Связка «быть / находиться»"],
 [729, 327, "Горы, река и село + Базовые предлоги места и направления"],
 [664, 223, "Погода и время суток + Согласование прилагательных"],
 [541, 130, "Качества, цвет и размеры + Сравнительная степень прилагательных"],
 [550, 57, "Практикум Модуля 3"],
 [435, 109, "Повседневные действия + Глаголы настоящего времени"],
 [362, 140, "Общение и восприятие + Отрицание"],
 [370, 213, "Гостеприимство за столом + Повелительное наклонение и запрет"],
 [411, 286, "Место и желание + Модальные конструкции"],
 [305, 327, "Практикум Модуля 4"],
 [215, 348, "Прошедшее время и связная речь"],
 [264, 223, "Поступки и впечатления + Прошедшее время переходных глаголов"],
 [199, 261, "Уточнение событий + Отрицание и вопросы в прошедшем времени"],
 [89, 242, "Чувства и причины + Сложные предложения и союзы"],
 [63, 196, "Итоговый экзамен курса"]
];

const LESSON_TITLES=[
 'Приветствия',
 'Знакомство',
 'Предметы вокруг',
 'Вопросы',
 'Практикум Модуля 1',
 'Моя семья',
 'Родной дом',
 'Числа',
 'Родственные связи',
 'Практикум Модуля 2',
 'Еда и напитки',
 'Горы, река и село',
 'Погода и время',
 'Качества и размеры',
 'Практикум Модуля 3',
 'Повседневные действия',
 'Общение',
 'Гостеприимство',
 'Место и желание',
 'Практикум Модуля 4',
 'Прошедшее время',
 'Поступки и впечатления',
 'Уточнение событий',
 'Чувства и причины',
 'Итоговый экзамен'
];

const LESSON_DESCRIPTIONS=[
 'Приветствия и особенности произношения',
 'Личные местоимения и знакомство',
 'Указательные местоимения',
 'Вопросительные слова и порядок слов',
 'Повторение темы модуля',
 'Притяжательные местоимения',
 'Число существительных',
 'Счёт и составные числительные',
 'Косвенный падеж местоимений',
 'Повторение темы модуля',
 'Связка «быть / находиться»',
 'Предлоги места и направления',
 'Согласование прилагательных',
 'Сравнительная степень прилагательных',
 'Повторение темы модуля',
 'Глаголы настоящего времени',
 'Отрицание в общении',
 'Повелительное наклонение и запрет',
 'Модальные конструкции',
 'Повторение темы модуля',
 'Связная речь о прошлом',
 'Прошедшее время переходных глаголов',
 'Отрицание и вопросы о прошлом',
 'Сложные предложения и союзы',
 'Проверка знаний курса'
];

const LANGS=[
 ['Шугнанский','sgh','🇹🇯',71.5,37.5,1],
 ['Ваханский','wbl','🇹🇯',72.7,37,0],
 ['Язгулямский','yah','🇹🇯',71.4,38.3,0],
 ['Ягнобский','yai','🇹🇯',70.8,39,0],
 ['Таджикский','tgk','🇹🇯',68.8,38.6,0],
 ['Пушту','pbt','🇦🇫',66,33,0],
 ['Персидский','pes','🇮🇷',52,32,0],
 ['Курдский','kmr','🇹🇷',43,37,0],
 ['Осетинский','oss','🇷🇺',44.2,42.8,0]
];

const I18={
 ru:['Уроки','Игры','Словарь','Чаты','Профиль','НАЧАТЬ УРОК'],
 tj:['Дарсҳо','Бозиҳо','Луғат','Чатҳо','Профил','ШУРӮЪ КАРДАН'],
 en:['Lessons','Games','Dictionary','Chats','Profile','START LESSON'],
 fa:['درس‌ها','بازی‌ها','واژگان','گفتگو','پروفایل','شروع درس']
};

let lang='ru',sel=null;
const DUO_MODE_KEY='aria.lessons.duoMode';
let duoMode=true;
try{
 const savedDuoMode=localStorage.getItem(DUO_MODE_KEY);
 if(savedDuoMode!==null) duoMode=savedDuoMode==='true';
}catch(error){
 console.warn('Unable to restore lesson mode.',error);
}

// ---------- ГЕНЕРАЦИЯ КАРТЫ ГБАО ----------
const D={"R": "M552,32L517,34L501,42L494,51L486,51L485,56L461,54L453,59L445,59L438,54L432,58L411,58L403,51L379,51L376,54L363,54L357,61L352,61L349,64L341,64L334,69L333,78L323,90L323,114L320,117L306,117L306,130L302,133L290,134L290,182L286,184L286,187L283,190L262,189L261,198L251,202L250,213L221,211L221,218L214,221L214,229L211,232L202,235L174,237L166,229L166,218L141,218L139,194L134,187L134,174L118,174L115,179L109,179L107,184L96,184L91,174L83,174L80,178L72,178L69,182L66,182L64,189L54,190L54,198L59,202L59,213L54,218L48,218L48,226L19,254L19,269L22,272L22,280L26,282L26,290L22,293L22,301L19,304L19,315L14,320L16,341L29,339L30,334L40,325L53,318L53,309L61,291L70,285L70,277L77,275L83,264L94,256L128,256L133,266L149,266L157,277L163,282L174,283L182,291L182,306L178,312L174,325L170,328L165,344L166,362L174,363L178,370L190,368L192,365L206,365L210,360L219,362L219,379L211,387L211,410L205,427L206,453L205,459L202,461L205,488L197,512L195,542L202,546L202,565L206,566L206,571L213,581L214,597L237,619L269,619L307,586L312,586L336,563L352,554L386,552L389,549L398,549L406,546L429,502L440,501L448,491L456,490L461,485L470,485L483,466L491,466L502,456L520,456L526,451L539,451L554,459L571,459L574,462L574,469L571,472L558,474L552,482L552,493L560,498L595,496L603,488L624,485L645,474L656,474L662,461L678,461L682,464L691,461L704,461L709,464L738,462L750,470L750,477L758,482L758,486L765,491L773,490L773,482L776,478L786,478L797,472L805,472L805,459L810,453L810,448L814,445L810,443L797,424L786,424L774,413L774,406L771,405L771,394L778,382L782,379L784,370L781,365L771,360L771,350L768,344L768,320L760,320L757,314L750,309L750,302L747,299L746,266L754,254L754,227L746,226L738,218L726,218L722,211L714,206L701,205L694,198L680,198L678,195L650,195L642,192L627,192L624,194L624,202L618,205L616,219L613,222L602,221L597,213L587,211L586,205L576,194L576,174L568,165L570,154L587,152L587,123L570,120L565,114L565,102L560,101L550,80L547,78L547,72L552,70L557,64L557,43Z", "dis": {"murghab": "M334,69L333,78L323,90L323,114L320,117L306,117L306,130L302,133L290,134L290,173L320,171L325,174L326,194L339,205L344,237L382,235L392,226L397,226L402,229L405,238L419,251L421,261L416,274L421,294L419,309L406,318L406,326L422,354L421,384L440,408L443,419L443,429L435,442L435,446L440,451L437,469L454,490L461,485L470,485L483,466L491,466L502,456L520,456L526,451L539,451L554,459L571,459L574,462L574,469L571,472L558,474L552,482L552,493L560,498L595,496L603,488L624,485L645,474L656,474L662,461L678,461L682,464L691,461L704,461L709,464L738,462L750,470L750,477L755,478L758,486L765,491L773,490L773,482L776,478L786,478L797,472L805,472L805,459L810,448L814,445L810,443L797,424L786,424L774,413L771,394L782,379L784,370L771,360L768,320L760,320L750,309L750,302L747,299L746,266L754,254L754,227L746,226L738,218L726,218L714,206L701,205L694,198L680,198L678,195L627,192L624,194L624,202L618,205L616,219L613,222L602,221L597,213L587,211L586,205L576,194L576,174L568,165L570,154L587,152L587,123L570,120L565,114L565,102L560,101L550,80L547,78L547,72L557,64L557,43L552,32L517,34L501,42L494,51L486,51L485,56L461,54L453,59L445,59L438,54L432,58L411,58L403,51L379,51L376,54L363,54L357,61L341,64Z", "darvaz": "M134,174L118,174L115,179L109,179L107,184L96,184L91,174L83,174L80,178L72,178L66,182L64,189L54,190L54,198L59,202L59,213L54,218L48,218L48,226L19,254L19,269L22,272L22,280L26,282L26,290L19,304L19,315L14,320L16,341L29,339L40,325L53,318L53,309L61,291L70,285L70,277L77,275L86,261L94,256L128,256L133,266L150,266L158,250L174,237L166,229L166,218L139,216L139,194L134,187Z", "vanj": "M323,174L290,174L290,182L283,190L262,189L261,198L251,202L250,213L221,211L221,218L214,221L214,229L211,232L176,237L160,250L150,267L154,274L163,282L174,283L182,291L182,302L203,326L221,330L238,325L243,320L253,291L266,288L275,282L286,282L306,291L312,290L326,272L339,266L334,242L342,237L338,205L325,194Z", "rushan": "M418,251L403,238L400,229L392,227L382,237L352,237L338,240L336,251L341,266L326,274L312,291L306,293L286,283L275,283L266,290L253,293L245,320L238,326L224,331L203,328L182,304L178,312L178,318L168,333L165,358L166,362L174,363L178,370L190,368L192,365L206,365L210,360L218,360L219,379L214,382L229,395L235,411L245,413L253,398L262,395L293,374L312,374L328,365L346,360L370,362L381,347L413,347L414,344L406,331L405,318L418,309L419,294L414,280L419,261Z", "shughnan": "M419,349L381,349L370,363L346,362L328,366L312,376L293,376L262,397L253,400L245,414L235,413L227,395L214,384L211,387L210,418L205,427L206,453L205,459L202,461L205,480L203,496L210,491L227,490L222,474L224,458L227,454L238,458L250,467L254,467L266,456L274,453L285,437L302,437L325,427L333,427L341,434L366,434L376,440L376,450L379,451L384,448L384,442L387,438L394,438L400,445L413,446L418,451L432,450L442,429L442,419L438,408L419,384Z", "roshtqala": "M438,451L435,448L432,451L418,453L413,448L400,446L394,440L387,440L386,448L379,453L374,450L374,440L366,435L341,435L333,429L325,429L302,438L285,438L277,451L254,469L250,469L238,459L227,456L224,474L229,483L230,498L245,518L246,534L266,536L280,547L293,542L304,533L320,525L336,525L339,517L347,510L370,510L382,507L392,496L400,493L403,474L416,462L435,464L438,459Z", "ishkashim": "M453,490L434,464L416,464L405,474L402,493L392,498L382,509L370,512L347,512L341,517L336,526L320,526L304,534L293,544L280,549L266,538L248,538L245,534L243,518L227,491L210,493L198,504L195,542L202,546L202,565L206,566L206,571L213,581L214,597L237,619L269,619L301,590L312,586L336,563L352,554L386,552L389,549L406,546L427,504L440,501L448,491Z"}, "panj": "M56,190L54,198L59,206L56,214L48,218L46,227L38,235L30,243L24,251L19,259L19,269L22,278L26,286L22,296L19,306L19,315L14,325L14,334L19,341L29,339L35,331L43,325L53,318L53,309L58,299L62,290L70,285L72,275L80,270L86,261L96,256L106,256L115,256L125,256L133,262L139,266L149,266L155,274L163,282L173,283L181,290L182,299L179,309L178,318L171,328L168,336L165,346L165,355L170,362L176,368L186,368L194,365L203,365L211,360L219,363L219,373L216,381L211,390L211,400L211,410L208,419L205,429L206,438L206,448L205,458L202,466L203,475L205,485L203,494L198,504L197,514L197,523L195,533L195,542L202,549L202,558L205,565L210,574L213,584L214,594L221,602L227,611L237,619L246,619L256,619L266,619L275,614L285,605L294,597L302,590L310,586L318,579L326,573L334,566L342,560L352,554L362,552L371,552L381,552L390,549L400,547L408,542", "lab": [["Мургаб", 640, 272], ["Дарваз", 84, 243], ["Ванч", 255, 251], ["Рушан", 309, 322], ["Шугнан", 325, 412], ["Рошткала", 318, 482], ["Ишкашим", 302, 546]], "RV": {"gunt": [[390, 384], [346, 411], [297, 431], [256, 442], [215, 444]], "shak": [[370, 504], [321, 483], [272, 467], [215, 444]], "bart": [[411, 286], [354, 317], [297, 327], [256, 338], [215, 348]], "murg": [[680, 307], [608, 302], [517, 286], [416, 286]], "vanj": [[337, 223], [272, 244], [199, 261]], "alich": [[599, 390], [501, 396], [435, 400], [390, 384]]}, "RG": [[[223, 192], [288, 161], [370, 130], [452, 109]], [[240, 483], [337, 452], [435, 452]], [[288, 296], [403, 327], [501, 338]], [[680, 109], [745, 255], [762, 359]], [[452, 483], [566, 483], [680, 421]], [[207, 234], [272, 275]], [[337, 359], [403, 348]]]};
const R=D.R,K=1.6,GP=(lo,la)=>[(12+(lo-70.35)*102)*K,(20+(39.47-la)*130)*K];
const RIV=Object.assign({panj:D.panj},Object.fromEntries(Object.entries(D.RV).map(([k,v])=>[k,'M'+v.map(p=>p.join(',')).join('L')])));
const FILL={murghab:'#F3E8B4',darvaz:'#CDBFE0',vanj:'#EEC6CE',rushan:'#86B5B0',shughnan:'#ADAAD8',roshtqala:'#E8A0B5',ishkashim:'#8FCBB8'};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

function cr(p){let d=`M${p[0][0]},${p[0][1]}`;for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],e=p[i+2]||c;d+=`C${b[0]+(c[0]-a[0])/6},${b[1]+(c[1]-a[1])/6} ${c[0]-(e[0]-b[0])/6},${c[1]-(e[1]-b[1])/6} ${c[0]},${c[1]}`}return d}
function peak(x,y,s){return `<path d="M${x-s},${y+s*.8}L${x},${y-s}L${x+s},${y+s*.8}Z" fill="#B3BECE"/><path d="M${x},${y-s}L${x+s},${y+s*.8}L${x+s*.15},${y+s*.8}Z" fill="#8A97AB"/><path d="M${x-s*.4},${y-s*.4}L${x},${y-s}L${x+s*.4},${y-s*.4}L${x+s*.12},${y-s*.15}L${x-s*.14},${y-s*.3}Z" fill="#fff"/>`}
function house(x,y){return `<g transform="translate(${x},${y})"><rect x="-4" y="-2" width="8" height="5" fill="#D9B98A"/><path d="M-5,-2L-3,-5H3L5,-2Z" fill="#8B5E3C"/></g>`}
const TOWNS=[['Хорог',71.55,37.49,1],['Мургаб',73.96,38.17,1],['Ишкашим',71.61,36.76,1],['Калайхумб',70.78,38.46],['Ванч',71.45,38.37],['Рушан',71.55,37.95],['Аличур',73.7,37.77],['Лангар',72.65,37.05],['Булункуль',72.9,37.65]];
const LAKES=[['оз. Каракуль',73.55,39.03,21,26,0],['оз. Сарез',72.75,38.25,22,6,-35],['Яшилькуль',72.62,37.77,9,4,0],['оз. Зоркуль',73.7,37.45,14,5,0]];
const PEAKS=[['пик Исмоили Сомони 7495 м',72.4,38.98],['ледник Федченко',72.5,38.7],['хр. Академии наук',72.9,39.2],['хр. Шахдара',72.4,37.25]];

const AN={
 ibex:`<ellipse rx="11" ry="6" fill="#8B6B4A"/><circle cx="12" cy="-6" r="4" fill="#7A5C3E"/><path d="M12,-9C8,-22 -2,-20 -7,-12" fill="none" stroke="#4B3825" stroke-width="2.2" stroke-linecap="round"/><path d="M15,-3l1,4" stroke="#4B3825" stroke-width="1.4"/><g fill="#5B4630"><rect x="-9" y="4" width="2.2" height="9"/><rect x="-4" y="4" width="2.2" height="9"/><rect x="4" y="4" width="2.2" height="9"/><rect x="8" y="4" width="2.2" height="9"/></g>`,
 leopard:`<path d="M-10,0C-24,-4 -22,-16 -12,-16" fill="none" stroke="#C5CCD6" stroke-width="4" stroke-linecap="round"/><ellipse rx="12" ry="6" fill="#DDE3EA"/><circle cx="13" cy="-4" r="5" fill="#DDE3EA"/><path d="M10,-8l1,-4l3,3zM15,-8l2,-4l1,4z" fill="#C5CCD6"/><g fill="#475569"><circle cx="-5" cy="-2" r="1.6"/><circle cx="0" cy="2" r="1.6"/><circle cx="4" cy="-3" r="1.6"/><circle cx="-8" cy="2" r="1.4"/><circle cx="14" cy="-5" r="1"/></g><g fill="#C5CCD6"><rect x="-8" y="4" width="3" height="8" rx="1"/><rect x="-3" y="4" width="3" height="8" rx="1"/><rect x="4" y="4" width="3" height="8" rx="1"/><rect x="9" y="4" width="3" height="8" rx="1"/></g>`,
 argali:`<ellipse rx="11" ry="6" fill="#B89B72"/><circle cx="12" cy="-5" r="4" fill="#A88B62"/><path d="M10,-8C0,-17 -7,-4 2,0C7,2 8,-4 5,-5" fill="none" stroke="#6B5334" stroke-width="2.4" stroke-linecap="round"/><g fill="#8A7048"><rect x="-9" y="4" width="2.2" height="9"/><rect x="-4" y="4" width="2.2" height="9"/><rect x="4" y="4" width="2.2" height="9"/><rect x="8" y="4" width="2.2" height="9"/></g>`,
 yurt:`<path d="M-10,4A10 9 0 0 1 10,4Z" fill="#fff" stroke="#94A3B8"/><path d="M-3,-4L0,-9L3,-4Z" fill="#B0476B"/><rect x="-2" y="-1" width="4" height="5" fill="#8B5E3C"/>`
};

function deco(){
 const T=(x,y,t,c='#7C2D12')=>`<text x="${x}" y="${y}" font-size="8" font-weight="700" fill="${c}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="2.5" stroke-linejoin="round">${t}</text>`;
 const A=(k,lo,la,s=1,f=1,lab='')=>{const [x,y]=GP(lo,la);return `<g transform="translate(${x},${y}) scale(${s*f},${s})">${AN[k]}</g>`+(lab?T(x,y+24*s,lab):'')};
 let o='';
 o+=A('ibex',72.75,37.4,1.1,1,'нахчир')+A('ibex',71.8,38.15,1,-1)+A('ibex',74.3,37.6,1,1)+A('ibex',72.05,37.15,.9,-1);
 o+=A('leopard',73.1,38.75,1.1,1,'снежный барс')+A('leopard',71.7,37.75,1,-1);
 o+=A('argali',74.1,38.35,1.1,-1,'архар (Марко Поло)')+A('argali',73.15,38.0,1,1);
 o+=A('yurt',73.8,38.05)+A('yurt',74.15,38.0)+A('yurt',73.35,38.9);
 const [kx,ky]=GP(71.55,37.49),cx=kx+26,cy=ky-4,HC=['#E7C9A0','#D9B98A','#F0D9B5'],RC=['#8B5E3C','#A0522D','#6B4528'];
 for(let k=0;k<15;k++){const x=cx+((k%5)-2)*10+(rnd()-.5)*3,y=cy+(Math.floor(k/5)-1)*10+(rnd()-.5)*3;o+=`<g transform="translate(${x},${y}) scale(1.15)"><rect x="-5" y="-1" width="10" height="6" fill="${HC[k%3]}"/><path d="M-7,-1L0,-7L7,-1Z" fill="${RC[(k+1)%3]}"/><rect x="-2" y="-10" width="4" height="3" fill="#6B4528"/></g>`}
 for(let k=0;k<9;k++)o+=`<circle cx="${cx+32+(rnd()-.5)*18}" cy="${cy+16+(rnd()-.5)*10}" r="${2.6+rnd()*1.6}" fill="${rnd()>.5?'#2FA36B':'#1F8A57'}"/>`;
 o+=T(cx+30,cy+30,'Бот. сад','#166534');
 const [sx,sy]=GP(72.78,38.25);
 [[-30,-22,9],[-10,-30,11],[15,-28,9],[40,-18,10],[-35,14,8],[32,16,9]].forEach(p=>o+=peak(sx+p[0],sy+p[1],p[2]));
 const [ux,uy]=GP(72.55,38.25);
 o+=`<path d="M${ux-7},${uy+4}L${ux},${uy-6}L${ux+8},${uy+4}Z" fill="#A8896A" stroke="#7C6347"/>`+T(ux,uy+16,'Усойская плотина','#7C6347');
 return o;
}

function neighbors(){
 const RP=R.match(/-?\d+,-?\d+/g).map(s=>s.split(',').map(Number)),e=RP.length-1;
 const nr=(x,y)=>RP.reduce((b,p,i)=>{const d=Math.hypot(p[0]-x,p[1]-y);return d<b[0]?[d,i]:b},[1e9,0])[1];
 const iTK=nr(349,64),iTA=nr(16,341),iAC=nr(758,486),sl=(a,b)=>RP.slice(a,b+1);
 const wak=[[708,542],[620,556],[540,560],[452,580],[380,625],[300,665],[230,700],[160,730]],dur=[[190,900],[140,1090],[70,1260],[-100,1500]];
 const kc=[[598,-16],[843,-182],[1500,-700]],pc=[[1100,1300],[941,858],[843,577]],ta=[[-60,360],[-160,420],[-300,520],[-600,720],[-1500,1300]];
 const C=[
  ['#E8E1D0',[...sl(iTA,iAC),...wak,...dur,[-1500,1500],[-1500,1300],[-600,720],[-300,520],[-160,420],[-60,360]]],
  ['#E3E6D3',[...wak,...dur,[1250,1500],...pc]],
  ['#EBDCD8',[...sl(iAC,e),RP[0],...kc,[1500,1500],[1250,1500],...pc,[708,542]]],
  ['#DCE8D8',[...sl(0,iTK),[300,40],[200,20],[60,8],[-1500,-30],[-1500,-1500],[1500,-1500],[1500,-700],[843,-182],[598,-16]]],
  ['#E4DEEC',[...sl(iTK,iTA),...ta,[-1500,-30],[60,8],[200,20],[300,40]]]
 ];
 return C.map(([f,a])=>`<path d="M${a.map(p=>p.join(',')).join('L')}Z" fill="${f}" stroke="#94A3B8" stroke-width="1.3" stroke-dasharray="6 3" stroke-linejoin="round"/>`).join('');
}

function build(){
 let peaks='',trees='',homes='';
 D.RG.forEach(r=>{for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],n=Math.hypot(b[0]-a[0],b[1]-a[1])/16|0;for(let k=0;k<=n;k++){const t=k/n;peaks+=peak(a[0]+(b[0]-a[0])*t+(rnd()-.5)*20,a[1]+(b[1]-a[1])*t+(rnd()-.5)*20,8+rnd()*9)}}});
 const tmp=document.createElementNS('http://www.w3.org/2000/svg','svg');
 Object.keys(RIV).filter(k=>k!='murg'&&k!='alich').forEach(k=>{const p=document.createElementNS(tmp.namespaceURI,'path');p.setAttribute('d',RIV[k]);tmp.appendChild(p);const len=p.getTotalLength();for(let s=0;s<len;s+=14){const q=p.getPointAtLength(s);for(let j=0;j<2;j++)trees+=`<circle cx="${q.x+(rnd()-.5)*18}" cy="${q.y+(rnd()-.5)*18}" r="${2+rnd()*1.6}" fill="${rnd()>.5?'#2FA36B':'#3DB87D'}"/>`}});
 TOWNS.forEach(t=>{const [x,y]=GP(t[1],t[2]);homes+=house(x-8,y-6)+house(x+7,y-4)});
 const lab=(x,y,t,c='#475569',w=600,sz=9.5)=>`<text x="${x}" y="${y}" font-size="${sz}" font-weight="${w}" fill="${c}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round">${t}</text>`;
 const prog=cr(L.slice(0,CUR).map(p=>[p[0],p[1]])),route=cr(L.map(p=>[p[0],p[1]]));
 const pins=L.map((p,i)=>{const n=i+1,c=n<CUR?'dn':n==CUR?'cu':n<=CUR+2?'op':'lk',r=n==CUR?15:11;return `<g class="pin ${c}" data-i="${i}" transform="translate(${p[0]},${p[1]})">${n==CUR?'<circle class="pulse" r="15" fill="#5865F2" opacity=".5"/>':''}<circle class="ring" r="${r+4}" fill="none" opacity="0"/><circle r="${r}" fill="${c=='lk'?'#F1F5F9':'url(#ag)'}" stroke="${c=='lk'?'#CBD5E1':'#fff'}" stroke-width="2.5"/><text text-anchor="middle" y="4" ${n==CUR?'font-size="13"':''}>${c=='dn'?'✓':n}</text></g>`}).join('');

 $('stage').innerHTML=`<svg style="overflow:visible" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
 <defs>
  <linearGradient id="ag" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#35BDF8"/><stop offset=".5" stop-color="#5865F2"/><stop offset="1" stop-color="#7E42F5"/></linearGradient>
  <pattern id="gm" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20,0H0V20" fill="none" stroke="#B9CADF" stroke-width=".7"/></pattern>
  <pattern id="gM" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100,0H0V100" fill="none" stroke="#9FB5D0" stroke-width="1.2"/></pattern>
  <clipPath id="rc"><path d="${R}"/></clipPath>
  <filter id="bl"><feGaussianBlur stdDeviation="6"/></filter>
 </defs>
 <rect x="-1500" y="-1500" width="${W+3000}" height="${H+3000}" fill="#DCE7F3"/>
 ${neighbors()}
 <rect x="-1500" y="-1500" width="${W+3000}" height="${H+3000}" fill="url(#gm)"/>
 <rect x="-1500" y="-1500" width="${W+3000}" height="${H+3000}" fill="url(#gM)"/>
 ${lab(120,560,'АФГАНИСТАН','#7B8CA6',700,12)}
 ${lab(770,150,'КИТАЙ','#7B8CA6',700,11)}
 ${lab(520,24,'КЫРГЫЗСТАН','#7B8CA6',700,11)}
 ${lab(150,160,'ТАДЖИКИСТАН','#7B8CA6',700,9)}
 ${lab(420,740,'ПАКИСТАН','#7B8CA6',700,12)}
 <g clip-path="url(#rc)">
  ${Object.entries(D.dis).map(([k,d])=>`<path d="${d}" fill="${FILL[k]}" stroke="#fff" stroke-opacity=".7" stroke-width="1.4"/>`).join('')}
  ${Object.keys(RIV).filter(k=>k!='panj').map(k=>`<path d="${RIV[k]}" fill="none" stroke="#fff" stroke-width="20" filter="url(#bl)" opacity=".5"/>`).join('')}
  ${peaks}
  ${LAKES.map(l=>{const [x,y]=GP(l[1],l[2]);return `<ellipse cx="${x}" cy="${y}" rx="${l[3]}" ry="${l[4]}" transform="rotate(${l[5]} ${x} ${y})" fill="#7DD3FC" stroke="#0EA5E9" stroke-width="1.3"/>`}).join('')}
  ${Object.values(RIV).map(d=>`<path d="${d}" fill="none" stroke="#22C1D6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  ${trees}${homes}${deco()}
 </g>
 <path d="${route}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".9"/>
 <path d="${route}" fill="none" stroke="#64748B" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"/>
 <path d="${prog}" fill="none" stroke="url(#ag)" stroke-width="5" stroke-linecap="round"/>
 <path d="${R}" fill="none" stroke="#B0476B" stroke-width="2.4" stroke-linejoin="round"/>
 <g>
  ${D.lab.map(l=>lab(l[1],l[2],l[0].toUpperCase(),'#334155',700,10).replace('<text ','<text letter-spacing="1.5" opacity=".75" '))}
  ${LAKES.map(l=>{const [x,y]=GP(l[1],l[2]);return lab(x,y+l[4]+12,l[0],'#0369A1',700,9)}).join('')}
  ${PEAKS.map(l=>{const [x,y]=GP(l[1],l[2]);return lab(x,y-12,'▲ '+l[0],'#7C2D12',700,8.5)}).join('')}
  ${TOWNS.map(t=>{const [x,y]=GP(t[1],t[2]);return lab(x,y+(t[3]?20:18),t[0],'#0F172A',t[3]?800:600,t[3]?11:9)}).join('')}
 </g>
 </svg><svg style="position:absolute;left:0;top:0" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${pins}</svg>`;
}
build();

// ---------- ПОСТРОЕНИЕ РЕЖИМА DUOLINGO ----------
function buildDuo(){
 const offsets=[0,-52,-72,-32,32,68,36,-28,-66,-24];
 const duoStatuses=LESSON_TITLES.map((_,i)=>{
  const n=i+1;
  if(n<CUR) return 'dn';
  if(n===CUR) return 'cu';
  return ADDED_LESSONS.includes(n)?'op':'lk';
 });
 const firstIncompleteIndex=duoStatuses.findIndex(status=>status!=='dn');
 let html='';
 MODS.forEach((mod,m)=>{
  html+=`<section class="duo-mod"><div class="duo-banner"><small>Модуль ${m+1} · ${mod[1]}</small><h3>${mod[0]}</h3><span>${mod[2]}</span></div><div class="duo-path">`;
  for(let k=0;k<5;k++){
   const i=m*5+k,n=i+1,st_=duoStatuses[i];
   const off=offsets[i%offsets.length];
   const icon=st_=='dn'?'✓':st_=='lk'?'🔒':n;
   const isAdded=ADDED_LESSONS.includes(n);
   html+=`<div class="duo-step">
    <div class="duo-node-wrap" style="transform:translateX(${off}px)">
     ${isAdded&&i===firstIncompleteIndex?`<span class="duo-start-pill" data-start-di="${i}">НАЧАТЬ</span>`:''}
     <button class="duo-node ${st_}" data-di="${i}" aria-label="Урок ${n}" ${isAdded?'':'disabled'}>${icon}</button>
    </div>
    <div class="duo-cap" style="transform:translateX(${off}px)">${LESSON_TITLES[i]}</div>
   </div>`;
  }
  html+=`</div></section>`;
 });
 $('duoView').innerHTML=html;
}
buildDuo();

function openLesson(n){
 if(ADDED_LESSONS.includes(n)){
  if(window.parent!==window){
   window.parent.postMessage({type:'aria-open-lesson',url:`/lessons/shughni/${n}/`},window.location.origin);
  }else{
   window.location.assign(`/lessons/shughni/${n}/`);
  }
  return;
 }
 toast('Урок '+n+': содержимое добавим позже');
}

function openDuoSheet(i){
 if(!ADDED_LESSONS.includes(i+1)) return;
 sel=i;
 const n=i+1,m=Math.floor(i/5),st_=n<CUR?'d':n==CUR?'a':ADDED_LESSONS.includes(n)?'o':'l';
 const lbl={d:'Пройден',a:'Текущий урок',o:'Доступен',l:'Закрыт'}[st_];
 const btnText=st_=='l'?'🔒 СНАЧАЛА ПРОЙДИТЕ ПРЕДЫДУЩИЙ':st_=='d'?'ПОВТОРИТЬ УРОК':I18[lang][5];
 document.querySelectorAll('.duo-node').forEach(b=>b.classList.toggle('sel',+b.dataset.di===i));
 const sheet=$('duoSheet');
 sheet.innerHTML=`<div class="duo-sheet-top"><span class="chip ${st_}">${lbl}</span><button class="duo-close" id="duoClose" aria-label="Закрыть">×</button></div>
  <div class="m">Модуль ${m+1} · ${MODS[m][0]}</div>
  <h3 id="duoSheetTitle">Урок ${n} · ${LESSON_TITLES[i]}</h3>
  <p>${LESSON_DESCRIPTIONS[i]}</p>
  <button class="go" type="button" data-open-lesson="${n}" ${st_=='l'?'disabled':''}>${btnText}</button>`;
 sheet.setAttribute('aria-labelledby','duoSheetTitle');
 sheet.hidden=false;
 sheet.showModal();
 $('duoClose').onclick=closeDuoSheet;
}

function closeDuoSheet(){
 const sheet=$('duoSheet');
 if(sheet.open) sheet.close();
 sheet.hidden=true;
 document.querySelectorAll('.duo-node').forEach(b=>b.classList.remove('sel'));
}

$('duoView').addEventListener('scroll',()=>{
 window.parent?.postMessage({type:'aria-lessons-scroll', scrollTop:$('duoView').scrollTop}, window.location.origin);
},{passive:true});

$('duoView').addEventListener('click',e=>{
 const node=e.target.closest('.duo-node');
 if(node){openDuoSheet(+node.dataset.di);}
 else{
  const start=e.target.closest('[data-start-di]');
  if(start){openDuoSheet(+start.dataset.startDi);}
  else if(!e.target.closest('.duo-sheet')){$('duoSheet').classList.remove('on');$('duoSheet').hidden=true;document.querySelectorAll('.duo-node').forEach(b=>b.classList.remove('sel'));}
 }
});
$('duoSheet').addEventListener('click',e=>{
 if(e.target===$('duoSheet')){
  const bounds=$('duoSheet').getBoundingClientRect();
  if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom) closeDuoSheet();
  return;
 }
 const button=e.target.closest('[data-open-lesson]');
 if(button&&!button.disabled) openLesson(+button.dataset.openLesson);
});
$('duoSheet').addEventListener('close',()=>{
 $('duoSheet').hidden=true;
 document.querySelectorAll('.duo-node').forEach(b=>b.classList.remove('sel'));
});

// Переключение между Картой Памира и Режимом Duolingo
function setDuoMode(enabled){
 duoMode=enabled;
 $('duoView').hidden=!duoMode;
 $('vp').hidden=duoMode;
 $('app').classList.toggle('duo-mode',duoMode);
 $('gh').hidden=duoMode;
 $('zi').hidden=duoMode;
 $('zo').hidden=duoMode;
 $('hm').hidden=duoMode;
 $('modeBtn').classList.toggle('in-duo',duoMode);
 $('modeBtn').innerHTML=duoMode?'🗺️':'🛤️';
 $('modeBtn').title=duoMode?'Вернуться на карту Памира':'Режим Duolingo';
 $('modeBtn').setAttribute('aria-label',duoMode?'Карта Памира':'Режим Duolingo');
 $('duoSheet').classList.remove('on');
 $('duoSheet').hidden=true;
 closeSheet();
 if(duoMode){
  $('duoView').scrollTop=0;
 }
 window.parent?.postMessage({type:'aria-lessons-mode',duoMode}, window.location.origin);
 try{
  localStorage.setItem(DUO_MODE_KEY,String(duoMode));
 }catch(error){
  console.warn('Unable to save lesson mode.',error);
 }
}
$('modeBtn').onclick=()=>{
 setDuoMode(!duoMode);
};
setDuoMode(duoMode);

// ---------- КАМЕРА И ЖЕСТЫ НА КАРТЕ ----------
const vp=$('vp'),st=$('stage');let S=1,TX=0,TY=0;
const minS=()=>Math.min(vp.clientWidth/W,vp.clientHeight/H);
function clampMapTransform(){
 const cw=vp.clientWidth,ch=vp.clientHeight,m=minS();
 S=Math.min(Math.max(S,m),Math.max(m*4,2.6));
 TX=W*S<=cw?(cw-W*S)/2:Math.min(0,Math.max(cw-W*S,TX));
 TY=H*S<=ch?(ch-H*S)/2:Math.min(0,Math.max(ch-H*S,TY));
 st.style.transform=`translate(${TX}px,${TY}px) scale(${S})`;
 const sb=$('sb');
 if(sb){
  const fl=TY+(+sb.dataset.y)*S<210;
  sb.classList.toggle('fl',fl);
  sb.style.transformOrigin=fl?'50% 0':'50% 100%';
  sb.style.transform=fl?`translate(-50%,0) translateY(24px) scale(${1/S})`:`translate(-50%,-100%) translateY(-24px) scale(${1/S})`;
 }
}
function fly(x,y,z){st.classList.add('fly');S=z||S;const sheetOn=$('sh').classList.contains('on');TX=vp.clientWidth/2-x*S;TY=vp.clientHeight*(sheetOn?.66:.5)-y*S;clampMapTransform();setTimeout(()=>st.classList.remove('fly'),600)}
function zoom(k,cx,cy){cx=cx??vp.clientWidth/2;cy=cy??vp.clientHeight/2;const n=S*k,m=minS(),ns=Math.min(Math.max(n,m),Math.max(m*4,2.6)),r=ns/S;TX=cx-(cx-TX)*r;TY=cy-(cy-TY)*r;S=ns;clampMapTransform()}

const ptr=new Map();let mv=0,dt=null,pinch=null,vel={x:0,y:0,t:0},lastTap={t:0,x:0,y:0},raf=0,tapOK=false;
const rel=e=>{const b=vp.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};
const two=()=>{const a=[...ptr.values()];return{d:Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1])||1,x:(a[0][0]+a[1][0])/2,y:(a[0][1]+a[1][1])/2}};
function stopInertia(){cancelAnimationFrame(raf)}
function inertia(){const t=()=>{vel.x*=.93;vel.y*=.93;if(Math.hypot(vel.x,vel.y)<.15)return;TX+=vel.x;TY+=vel.y;clampMapTransform();raf=requestAnimationFrame(t)};raf=requestAnimationFrame(t)}
function zoomTo(k,x,y){st.classList.add('fly');zoom(k,x,y);setTimeout(()=>st.classList.remove('fly'),600)}

vp.addEventListener('pointerdown',e=>{if(e.target.closest('#sb'))return;stopInertia();st.classList.remove('fly');ptr.set(e.pointerId,rel(e));vp.setPointerCapture(e.pointerId);
 if(ptr.size==1){mv=0;tapOK=true;dt=e.target.closest('.pin');vel={x:0,y:0,t:e.timeStamp}}else{tapOK=false;pinch=two();vp.classList.add('dg')}});
vp.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const o=ptr.get(e.pointerId),n=rel(e);ptr.set(e.pointerId,n);
 if(ptr.size>=2&&pinch){const c=two();zoom(c.d/pinch.d,c.x,c.y);TX+=c.x-pinch.x;TY+=c.y-pinch.y;clampMapTransform();pinch=c;return}
 const dx=n[0]-o[0],dy=n[1]-o[1];mv+=Math.hypot(dx,dy);
 if(mv>6){tapOK=false;vp.classList.add('dg');TX+=dx;TY+=dy;clampMapTransform();const dtm=Math.max(1,e.timeStamp-vel.t);vel={x:dx/dtm*16,y:dy/dtm*16,t:e.timeStamp}}});
function up(e){if(!ptr.has(e.pointerId))return;const was=ptr.size;ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;
 if(was==1){vp.classList.remove('dg');const [x,y]=rel(e),now=e.timeStamp;
  if(tapOK){if(now-lastTap.t<300&&Math.hypot(x-lastTap.x,y-lastTap.y)<28){lastTap.t=0;zoomTo(S>minS()*2.6?.35:1.9,x,y)}
   else{lastTap={t:now,x,y};if(dt)pick(+dt.dataset.i);else closeSheet()}}
  else if(e.timeStamp-vel.t<80&&Math.hypot(vel.x,vel.y)>2)inertia()}
 else if(ptr.size==1){tapOK=false}}
vp.addEventListener('pointerup',up);vp.addEventListener('pointercancel',e=>{ptr.delete(e.pointerId);pinch=null;vp.classList.remove('dg')});
vp.addEventListener('wheel',e=>{e.preventDefault();const b=vp.getBoundingClientRect();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.012:.0016)),e.clientX-b.left,e.clientY-b.top)},{passive:false});

setTimeout(()=>{const g=$('gh');if(g)g.style.display='none'},7000);
$('zi').onclick=()=>zoom(1.3);$('zo').onclick=()=>zoom(.77);$('hm').onclick=()=>{pick(CUR-1)};
new ResizeObserver(clampMapTransform).observe(vp);
requestAnimationFrame(()=>{S=2;fly(L[CUR-1][0],L[CUR-1][1],S);pick(CUR-1,true)});

// ---------- КАРТОЧКА УРОКА НА КАРТЕ ----------
function pick(i){
 sel=i;document.querySelectorAll('.pin').forEach(p=>p.classList.toggle('sel',+p.dataset.i===i));
 const n=i+1,m=Math.floor(i/5),st_=n<CUR?'d':n==CUR?'a':ADDED_LESSONS.includes(n)?'o':'l',lbl={d:'Пройден',a:'Текущий урок',o:'Доступен',l:'Закрыт'}[st_];
 $('sh').innerHTML=`<div class="gr"></div><span class="chip ${st_}">${lbl}</span><div class="m">Модуль ${m+1} · ${MODS[m][0]}</div><h3>Урок ${n} · ${LESSON_TITLES[i]}</h3><p>${LESSON_DESCRIPTIONS[i]}</p><button class="go" id="go" ${st_=='l'?'disabled':''}>${st_=='l'?'🔒 СНАЧАЛА ПРОЙДИТЕ ПРЕДЫДУЩИЙ':st_=='d'?'ПОВТОРИТЬ УРОК':I18[lang][5]}</button>`;
 $('sh').classList.add('on');fly(L[i][0],L[i][1],Math.max(S,2));showBub(i,st_);
}
function showBub(i,s){
 $('sb')?.remove();
 const d=document.createElement('div'),ok=s!='l';
 d.id='sb';
 const info=$('sh').innerHTML.replace(/<div class="gr"><\/div>/,'').replace(/<button[\s\S]*<\/button>/,'');
 d.dataset.y=L[i][1];
 d.innerHTML=`<div class="cc">${info}<button type="button" data-open-lesson="${i+1}" ${ok?'':'disabled'}>${ok?(s=='d'?'ПОВТОРИТЬ УРОК':I18[lang][5]):'🔒 СНАЧАЛА ПРОЙДИТЕ ПРЕДЫДУЩИЙ'}</button></div><i></i>`;
 d.style.left=L[i][0]+'px';d.style.top=L[i][1]+'px';st.appendChild(d);
 d.querySelector('[data-open-lesson]').addEventListener('click',e=>{
  if(!e.currentTarget.disabled) openLesson(+e.currentTarget.dataset.openLesson);
 });
 let sx=null;
 d.addEventListener('pointerdown',e=>{sx=e.target.closest('button')?null:[e.clientX,e.clientY]});
 d.addEventListener('pointerup',e=>{if(!sx)return;const dx=e.clientX-sx[0],dy=e.clientY-sx[1];sx=null;if(dy>50&&Math.abs(dy)>Math.abs(dx))closeSheet();else if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy))pick(Math.min(24,Math.max(0,i+(dx<0?1:-1))))});
 clampMapTransform();
}
function closeSheet(){$('sb')?.remove();$('sh').classList.remove('on');document.querySelectorAll('.pin').forEach(p=>p.classList.remove('sel'))}
$('sh').addEventListener('click',e=>{
 const button=e.target.closest('.go');
 if(!button||button.disabled||sel===null)return;
 openLesson(sel+1);
});

// ---------- ЯЗЫК ИНТЕРФЕЙСА ----------
$('sg').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 lang=b.dataset.l;
 document.querySelectorAll('#sg button').forEach(x=>x.setAttribute('aria-pressed',x===b));
 document.querySelectorAll('[data-n]').forEach(s=>s.textContent=I18[lang][s.dataset.n]);
 window.parent?.postMessage({type:'aria-lessons-language',lang},window.location.origin);
 if(sel!==null&&!duoMode)pick(sel);
 if(sel!==null&&duoMode)openDuoSheet(sel);
};

// ---------- ШТОРКА ЯЗЫКОВ + 3D-ГЛОБУС ----------
function cars(f=''){$('car').innerHTML=LANGS.filter(l=>(l[0]+l[1]).toLowerCase().includes(f.toLowerCase())).map(l=>`<button class="lc ${l[5]?'on':''}" data-c="${l[1]}"><div class="fl">${l[2]}</div><b>${l[0]}</b><span>${l[5]?'Активный курс':'Скоро'}</span></button>`).join('')}
cars();$('q').oninput=e=>cars(e.target.value);
$('car').onclick=e=>{const b=e.target.closest('.lc');if(!b)return;const l=LANGS.find(x=>x[1]==b.dataset.c);rot=[-l[3],-l[4]];if(!l[5])toast(l[0]+': курс скоро появится')};
$('lp').onclick=()=>{const o=!$('dr').classList.contains('on');$('dr').classList.toggle('on',o);$('lp').setAttribute('aria-expanded',o);if(o&&!window.gRun){window.gRun=1;draw()}};

const gl=$('gl'),g=gl.getContext('2d');
const EU=[[-10,36],[-9,43],[0,50],[8,54],[25,60],[30,70],[60,70],[100,77],[140,72],[180,68],[170,60],[140,52],[130,35],[122,30],[110,20],[105,10],[98,8],[90,22],[80,8],[72,20],[58,24],[50,30],[35,28],[35,36],[28,36],[12,38],[-5,36]];
const AF=[[-17,21],[-6,35],[10,37],[32,31],[43,12],[51,12],[40,-15],[32,-29],[18,-34],[12,-15],[9,4],[-8,4],[-17,14]];
const inP=(x,y,p)=>{let c=0;for(let i=0,j=p.length-1;i<p.length;j=i++)if((p[i][1]>y)!=(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0])c=!c;return c};
const LAND=[];for(let la=-34;la<=76;la+=4)for(let lo=-17;lo<=180;lo+=4)if(inP(lo,la,EU)||inP(lo,la,AF))LAND.push([lo,la]);
let rot=[-71.5,-37.5],gd=null;
function proj(lo,la){const R=Math.PI/180,l=(lo+rot[0])*R,p=la*R,p0=-rot[1]*R;const x=Math.cos(p)*Math.sin(l),y=Math.cos(p0)*Math.sin(p)-Math.sin(p0)*Math.cos(p)*Math.cos(l),z=Math.sin(p0)*Math.sin(p)+Math.cos(p0)*Math.cos(p)*Math.cos(l);return[210+x*190,210-y*190,z]}
function draw(){
 g.clearRect(0,0,420,420);
 const gr=g.createRadialGradient(150,130,20,210,210,200);
 gr.addColorStop(0,'#DDF1FF');gr.addColorStop(1,'#8FB9F2');
 g.fillStyle=gr;g.beginPath();g.arc(210,210,190,0,7);g.fill();
 g.fillStyle='#5865F2';
 LAND.forEach(p=>{const q=proj(...p);if(q[2]>0){g.globalAlpha=.25+.5*q[2];g.fillRect(q[0]-1.6,q[1]-1.6,3.2,3.2)}});
 g.globalAlpha=1;
 LANGS.forEach(l=>{const q=proj(l[3],l[4]);if(q[2]>0){g.fillStyle=l[5]?'#7E42F5':'#35BDF8';g.beginPath();g.arc(q[0],q[1],l[5]?7:4,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=2;g.stroke()}});
 if($('dr').classList.contains('on'))requestAnimationFrame(draw);else window.gRun=0;
}
draw();
gl.addEventListener('pointerdown',e=>{gd=[e.clientX,e.clientY,...rot];gl.setPointerCapture(e.pointerId)});
gl.addEventListener('pointermove',e=>{if(gd){rot=[gd[2]+(e.clientX-gd[0])*.4,Math.max(-80,Math.min(80,gd[3]+(e.clientY-gd[1])*.4))]}});
gl.addEventListener('pointerup',()=>gd=null);

// ---------- ТОСТ ----------
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;$('app').appendChild(d);setTimeout(()=>d.remove(),2200)}

window.addEventListener('message', event=>{
 if(event.source!==window.parent)return;
 const actions={
  'zoom-in':()=>$('zi')?.click(),
  'zoom-out':()=>$('zo')?.click(),
  'current':()=>$('hm')?.click(),
  'mode':()=>$('modeBtn')?.click()
 };
 actions[event.data]?.();
});
import type {Localized} from './schema';
export const encyclopediaIds = ['teyvat','star-rail','honkai-impact'] as const;
export type EncyclopediaId = typeof encyclopediaIds[number];
export type Encyclopedia = {id:EncyclopediaId; name:Localized; game:string; prefix:string; theme:string; features:{map:boolean}; locales:readonly ['en','ru']; calendars:readonly string[]};
export const encyclopedias:Record<EncyclopediaId,Encyclopedia>={
 'teyvat':{id:'teyvat',name:{en:'Teyvat',ru:'Тейват'},game:'Genshin Impact',prefix:'/teyvat',theme:'teyvat',features:{map:true},locales:['en','ru'],calendars:['teyvat-bp']},
 'star-rail':{id:'star-rail',name:{en:'Honkai: Star Rail',ru:'Honkai: Star Rail'},game:'Honkai: Star Rail',prefix:'/star-rail',theme:'star-rail',features:{map:false},locales:['en','ru'],calendars:[]},
 'honkai-impact':{id:'honkai-impact',name:{en:'Honkai Impact 3rd',ru:'Honkai Impact 3rd'},game:'Honkai Impact 3rd',prefix:'/honkai-impact',theme:'honkai-impact',features:{map:false},locales:['en','ru'],calendars:[]},
};
export function isEncyclopediaId(value:string):value is EncyclopediaId{return encyclopediaIds.includes(value as EncyclopediaId)}
export const sections=['history','timeline','characters','civilizations','factions','locations','events','sources','theories'] as const;

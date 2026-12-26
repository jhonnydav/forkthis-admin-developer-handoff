import type {ContentItem} from '@/models/content'

/** Fake recipe and counter order for developer QA. No copied account data. */
export function makeParityFixture(kind:'recipe'|'hack',id:string,suffix:string):ContentItem {
  const now=new Date().toISOString()
  const common={id,status:'draft' as const,author:'Local QA',createdAt:now,updatedAt:now}
  if(kind==='recipe') return {...common,kind,parityUnknownNutrition:['carbs'],payload:{
    id,title:'Citrus Rice Bowl'+suffix,description:'Rice with a squeeze of citrus.',image:'/img/figma-2026-10/c2e3f',time:'15 min',difficulty:'Easy',category:'lunch',
    calories:420,protein:12,carbs:0,fat:0,ingredients:['Cooked rice · 1 cup','Lemon · 1 wedge'],steps:['Place rice in a bowl.','Finish with a squeeze of lemon.'],filterTags:['Citrus'],
  }}
  return {...common,kind,parityUnknownNutrition:['protein'],payload:{
    id,title:'Citrus Chicken Order'+suffix,description:'Chicken bowl with citrus dressing on the side.',restaurant:'Citrus Kitchen',image:'/img/figma-2026-10/97568',category:'lunch',
    calories:360,protein:0,carbs:40,fat:0,filterTags:['Citrus'],tag:'Citrus',dietTag:'',etaMinutes:0,distanceMi:0,rating:0,
    orderScript:['Ask for the chicken bowl.','Request the citrus dressing on the side.'],proTip:'Specify dressing on the side.',whyItWorks:['The order separates the dressing.'],
    comparisonName:'',comparisonCalories:0,comparisonProtein:0,goalBenefits:[],
  }}
}

export function validGTIN(s){
 if(!/^(?:\d{8}|\d{12,14})$/.test(s)||/^0+$/.test(s))return false
 return [...s].reverse().reduce((sum,d,i)=>sum+Number(d)*(i%2?3:1),0)%10===0
}
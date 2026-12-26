// Amounts arrive as non-negative finite JSON numbers. Work in their decimal
// representation (including scientific notation) rather than quantizing each
// charge to a microdollar or treating binary addition noise as a budget breach.
// Return numbers for compatibility with existing receipt and checkpoint schemas.
function part(n){
  if(!Number.isFinite(n)||n<0)throw Error('Invalid USD amount');
  const [s,power='0']=String(n).split('e'),[whole,fraction='']=s.split('.');
  return {units:BigInt(whole+fraction),exponent:Number(power)-fraction.length};
}
function align(values){
  const parts=values.map(part),exponent=parts.reduce((m,p)=>Math.min(m,p.exponent),0);
  const units=parts.map(p=>p.units*10n**BigInt(p.exponent-exponent));
  return {units,exponent};
}
export function sumUsd(values){
  const {units,exponent}=align(values);
  return Number(units.reduce((a,b)=>a+b,0n).toString()+'e'+exponent);
}
export function exceedsUsd(values,budget){
  if(budget===Infinity)return false;
  const {units}=align([...values,budget]);
  const cap=units.pop();
  return units.reduce((a,b)=>a+b,0n)>cap;
}

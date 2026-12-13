// Newlines are explicit host boundaries. Only the original task controls planning.
export function facets(text){
  const parts=[...new Set(text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))]
  return parts.length>=2&&parts.length<=6?parts:[text]
}

// Reserve one slot per goal before spending a second. Shared files pay once.
// Missing rankings never borrow evidence from unrelated goals.
export function cover(rows,limit=6){
  const paths=new Set()
  for(let rank=0;rank<limit&&paths.size<limit;rank++){
    for(const row of rows){
      if(row[rank])paths.add(row[rank])
      if(paths.size===limit)break
    }
  }
  return [...paths]
}

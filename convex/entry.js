'use strict';
let takeEntry=(()=>{
 let data='';
 if(location.hash.startsWith('#access=')){
  data=location.hash.slice(8);
  history.replaceState(null,'',location.pathname+'#books');
 }
 return ()=>{const value=data;data='';return value}
})();

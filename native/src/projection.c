/* Serialize only the typed x86 structure. No access to the original JSON. */
#define H3PG_BUILD
#include "receiver.h"
#include <stdio.h>
#include <stdarg.h>

typedef struct { char *buf; uint32_t left; int error; } Writer;
static void emit(Writer *w,const char *fmt,...) {
    if(w->error)return;
    va_list args;
    va_start(args,fmt);
    int n=vsnprintf(w->buf,w->left,fmt,args);
    va_end(args);
    if(n<0||(uint32_t)n>=w->left){w->error=1;return;}
    w->buf+=n;
    w->left-=n;
}

static void items(Writer *w,int count,int limit,const Pair *pairs,const int32_t *ids) {
    if(count < -1 || count > limit){w->error=1;return;}
    if(count==-1){emit(w,",null");return;}
    emit(w,",[");
    for(int i=0;i<count;i++){
        if(i)emit(w,",");
        if(ids)emit(w,"%d",ids[i]);
        else emit(w,"[%d,%d]",pairs[i].id,pairs[i].extra);
    }
    emit(w,"]");
}

API int H3PG_Projection(const Position *p,char *out,uint32_t capacity){
    if(!p||!out||!capacity||p->count>42||p->active>=p->count)return -1;
    Writer w={out,capacity,0};
    emit(&w,"{\"turn\":[%u,%u,%u,%u,%u,%d,%d],\"heroes\":[",
         p->seq,p->index,p->round,p->side,p->active,p->tactics,p->waitPhase);
    for(int j=0;j<2;j++){
        const Hero *h=&p->hero[j];
        if(j)emit(&w,",");
        emit(&w,"[%d,%d,%d,%d,%d,%d,%d",h->id,h->attack,h->defense,h->power,h->knowledge,h->mana,h->casted);
        items(&w,h->equipped,32,h->artifacts,NULL);
        items(&w,h->stored,128,h->backpack,NULL);
        items(&w,h->skills,32,h->secondary,NULL);
        items(&w,h->known,256,NULL,h->learned);
        items(&w,h->bonus,256,NULL,h->granted);
        emit(&w,"]");
    }
    emit(&w,"],\"units\":[");
    for(uint32_t j=0;j<p->count;j++){
        const Unit *u=&p->units[j];
        if(j)emit(&w,",");
        emit(&w,"[%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,%d,",
             u->side,u->slot,u->stack,u->hex,u->creature,u->alive,u->maxHP,u->lostHP,
             u->attack,u->defense,u->speed,u->shots,u->retaliations,u->left,
             u->waiting,u->done,u->defending,u->twoHex,u->flying);
        if(u->spellCount < -1 || u->spellCount>32)return -1;
        if(u->spellCount==-1)emit(&w,"null");
        else {
            emit(&w,"[");
            for(int k=0;k<u->spellCount;k++){
                const Buff *b=&u->spells[k];
                if(k)emit(&w,",");
                emit(&w,"[%d,%d,%d]",b->id,b->rounds,b->level);
            }
            emit(&w,"]");
        }
        emit(&w,"]");
    }
    emit(&w,"]}");
    return w.error?-1:(int)(capacity-w.left);
}

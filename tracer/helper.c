/* Linked into the student's program by trace.py.
 *
 * The linker option --wrap=malloc makes the student's malloc() call
 * __wrap_malloc() below (same for calloc, realloc and free). We note every
 * block in pl_blocks[], and the tracer reads that table from GDB.
 *
 * Freed blocks are marked, never handed back. Their addresses are therefore
 * never reused, so a dangling pointer can always be recognised.
 *
 * This file is compiled WITHOUT -g, so GDB's "step" never stops inside it.
 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>

#define MAX_BLOCKS 1000
#define GAP 64            /* unused bytes after a block, so blocks never touch */
#define UNSET 0xFE        /* the byte gcc also uses for unset local variables  */

/* tracer.py reads these: keep the layout in step with read_blocks() there. */
struct pl_block { unsigned long address, size, freed; } pl_blocks[MAX_BLOCKS];
unsigned long pl_count = 0;
unsigned long pl_bad_free = 0;    /* 1 = double free, 2 = not a heap block */

/* Where the program itself is loaded: string constants live in here. */
extern char __executable_start, _end;
unsigned long pl_program_start, pl_program_end;

void *__real_malloc(size_t);

static void *new_block(size_t size, int fill)
{
    if (pl_count == MAX_BLOCKS || size > 100000000) return NULL;
    char *p = __real_malloc(size + GAP);
    if (p == NULL) return NULL;
    memset(p, fill, size);
    memset(p + size, UNSET, GAP);
    pl_blocks[pl_count].address = (unsigned long)p;
    pl_blocks[pl_count].size = size;
    pl_blocks[pl_count].freed = 0;
    pl_count++;
    return p;
}

void *__wrap_malloc(size_t size) { return new_block(size, UNSET); }

void *__wrap_calloc(size_t n, size_t size)
{
    if (size && n > (size_t)-1 / size) return NULL;
    return new_block(n * size, 0);
}

void __wrap_free(void *p)
{
    if (p == NULL) return;                       /* free(NULL) is allowed */
    for (unsigned long i = 0; i < pl_count; i++)
        if (pl_blocks[i].address == (unsigned long)p) {
            if (pl_blocks[i].freed) { pl_bad_free = 1; abort(); }
            pl_blocks[i].freed = 1;
            return;
        }
    pl_bad_free = 2;
    abort();
}

void *__wrap_realloc(void *old, size_t size)
{
    if (old == NULL) return new_block(size, UNSET);
    for (unsigned long i = 0; i < pl_count; i++)
        if (pl_blocks[i].address == (unsigned long)old && !pl_blocks[i].freed) {
            void *p = new_block(size, UNSET);
            if (p == NULL) return NULL;
            memcpy(p, old, size < pl_blocks[i].size ? size : pl_blocks[i].size);
            pl_blocks[i].freed = 1;
            return p;
        }
    pl_bad_free = 2;
    abort();
}

__attribute__((constructor)) static void pl_start(void)
{
    pl_program_start = (unsigned long)&__executable_start;
    pl_program_end = (unsigned long)&_end;
    struct rlimit cpu = { 3, 4 };       /* stops endless loops: SIGXCPU */
    setrlimit(RLIMIT_CPU, &cpu);
    setvbuf(stdout, NULL, _IONBF, 0);   /* output appears at once */
}

/* Runs when the program ends; the tracer has a breakpoint here. */
__attribute__((destructor)) void pl_finish(void)
{
    __asm__("");    /* stops gcc from removing an empty function */
}

"""Restrict a benchmark subprocess to local computation on Linux.

Use before importing third-party model libraries. This is an outbound socket
restriction for this process and its children, not a sandbox for untrusted code.
"""
import ctypes as c
import errno
import os
import socket
import sys


def restrict():
    sec = c.CDLL('libseccomp.so.2')
    sec.seccomp_init.argtypes = [c.c_uint32]
    sec.seccomp_init.restype = c.c_void_p
    sec.seccomp_syscall_resolve_name.argtypes = [c.c_char_p]
    sec.seccomp_rule_add.argtypes = [c.c_void_p, c.c_uint32, c.c_int, c.c_uint]
    sec.seccomp_load.argtypes = [c.c_void_p]
    context = sec.seccomp_init(0x7fff0000)  # SCMP_ACT_ALLOW
    if not context:
        raise RuntimeError('Cannot initialize network restriction')
    for name in [b'socket', b'connect']:
        syscall = sec.seccomp_syscall_resolve_name(name)
        if syscall < 0 or sec.seccomp_rule_add(context, 0x50000 | errno.EPERM, syscall, 0):
            raise RuntimeError('Cannot restrict sockets')
    if sec.seccomp_load(context):
        raise RuntimeError('Cannot enforce network restriction')
    try:
        socket.socket()
    except PermissionError:
        return
    raise RuntimeError('Socket creation still enabled')


if __name__ == '__main__':
    restrict()
    os.execv(sys.executable, [sys.executable, '-B', *sys.argv[1:]])
